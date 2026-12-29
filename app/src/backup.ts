// One file that holds everything: books, notes, recordings and progress. And a readable copy of the notes.
import { BlobReader, BlobWriter, TextReader, TextWriter, ZipReader, ZipWriter, configure } from '@zip.js/zip.js'
import { Share } from '@capacitor/share'
import { sameBook, type Book, type Moment, type Session } from './core'
import { goodId, readCopy, readNote, type Room } from './circle'
import { isPhone, store, tempFile } from './store'

configure({ useWebWorkers: false })
export interface Kept { books: Book[]; moments: Moment[]; sessions: Session[]; set?: unknown; /** books read together, with the notes others left */ rooms?: Room[]; name?: string }
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Gives a file to the reader: a share sheet on a phone, a download elsewhere. */
export async function hand(name: string, data: Blob) {
  if (isPhone) return void (await Share.share({ files: [await tempFile(name, data)] }))
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
/** Builds the backup. `missing` counts files that should be there but couldn't be read. */
export async function pack(k: Kept, progress: (f: number) => void, bookFile: (b: Book) => Promise<Blob>): Promise<{ file: Blob; missing: number }> {
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0 }), names: [string, () => Promise<Blob>][] = [...k.books.filter((b) => !b.gone).map((b): [string, () => Promise<Blob>] => [`books/${b.id}.epub`, () => bookFile(b)]), ...k.moments.filter((m) => m.kind === 'voice').map((m): [string, () => Promise<Blob>] => { const n = `audio/${m.id}.m4a`; return [n, () => store.getFile(n)] }), ...(k.rooms ?? []).flatMap((r) => r.notes).filter((n) => n.kind === 'voice' && n.sound === 'here').map((m): [string, () => Promise<Blob>] => { const n = `audio/${m.id}.m4a`; return [n, () => store.getFile(n)] })]
  let missing = 0
  await zip.add('state.json', new TextReader(JSON.stringify({ app: 'evening-street', v: 3, ...k })))
  for (const [i, [n, get]] of names.entries()) { let b: Blob | null = null; try { b = await get() } catch { missing++ } if (b) await zip.add(n, new BlobReader(b)); progress((i + 1) / names.length) }
  return { file: await zip.close(), missing }
}
export const sendBackup = (file: Blob) => hand(`Storeys backup ${day()}.zip`, file)

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, num = (x: unknown) => typeof x === 'number' && Number.isFinite(x), str = (x: unknown) => typeof x === 'string'
const pairs = (x: unknown) => Array.isArray(x) && x.every((p) => Array.isArray(p) && p.length === 2 && p.every(num))
const goodBook = (b: any): b is Book => !!b && ID.test(b.id) && str(b.title) && str(b.author) && str(b.lang) && [b.words, b.chars, b.pos, b.far, b.start, b.addedAt, b.openedAt].every(num) && b.chars > 0 && [0, 1, 2, 3, 4].includes(b.color) && ['want', 'reading', 'finished'].includes(b.status) && pairs(b.spans) && Array.isArray(b.sections) && b.sections.every(num) && Array.isArray(b.chapters) && b.chapters.length > 0 && b.chapters.every((c: any) => c && str(c.label) && num(c.offset)) && (b.marks === undefined || (Array.isArray(b.marks) && b.marks.every((m: any) => m && num(m.at) && str(m.text)))) && (b.print === undefined || str(b.print))
const goodMoment = (m: any): m is Moment => !!m && ID.test(m.id) && ID.test(m.book) && [m.section, m.start, m.end, m.at, m.relived].every(num) && [m.quote, m.before, m.after, m.text].every(str) && ['voice', 'text', 'mark'].includes(m.kind) && ['waiting', 'done', 'failed'].includes(m.state) && (m.levels === undefined || (Array.isArray(m.levels) && m.levels.every(num))) && (m.spot === undefined || (!!m.spot && num(m.spot.x) && num(m.spot.y)))
/** A shared book from a backup. Its notes go through the same checks as when they first arrived. */
function goodRoom(r: any): Room | null {
  if (!r || ![r.id, r.secret, r.me].every(goodId) || !['one', 'few', 'self'].includes(r.who) || ![r.made, r.born, r.seq, r.seats].every(num) || ![r.people, r.notes, r.feels, r.plans, r.dirty, r.up].every(Array.isArray)) return null
  const copy = readCopy(r.copy); if (!copy) return null
  const notes = r.notes.flatMap((n: any) => { const x = goodId(n?.by) && readNote(n.id, n.by, { m: { ...n, ...n.from }, o: n.from?.o, c: n.from?.c, re: n.re, ask: n.ask, last: n.last }); return x ? [{ ...x, ...(num(n.open) && { open: n.open }), ...(['here', 'gone'].includes(n.sound) && { sound: n.sound }) }] : [] })
  return { ...r, copy, notes, book: str(r.book) ? r.book : '', want: Array.isArray(r.want) ? r.want : [], people: r.people.filter((p: any) => goodId(p?.id) && str(p.name)).map((p: any) => ({ ...p, on: false })) }
}
/** Opens a backup and checks it. Files are only read when asked for. */
export async function unpack(file: Blob): Promise<{ kept: Kept; read(name: string): Promise<Blob | null> }> {
  const entries = new Map((await new ZipReader(new BlobReader(file)).getEntries()).map((e) => [e.filename, e as any])), s = entries.get('state.json')
  if (!s) throw new Error('not a backup')
  const d = JSON.parse(await s.getData(new TextWriter()))
  if (d?.app !== 'evening-street' || ![d.books, d.moments, d.sessions].every(Array.isArray)) throw new Error('not a backup')
  const books = d.books.filter(goodBook), ids = new Set(books.map((b: Book) => b.id))
  return { kept: { books, moments: d.moments.filter((m: any) => goodMoment(m) && ids.has(m.book)), sessions: d.sessions.filter((x: any) => x && ids.has(x.book) && num(x.start) && num(x.ms)), rooms: (Array.isArray(d.rooms) ? d.rooms : []).map(goodRoom).filter((r: Room | null) => !!r), ...(str(d.set?.name) && { name: d.set.name.slice(0, 24) }) }, read: async (n) => entries.get(n)?.getData(new BlobWriter()) ?? null }
}
/** Adds a backup to what is already here. Nothing already here is replaced. */
export function merge(now: Kept, old: Kept): Kept & { newBooks: Book[]; newMoments: Moment[]; newRooms: Room[] } {
  const same = new Map<string, string>(), newBooks: Book[] = []
  for (const b of old.books) { const x = now.books.find((n) => n.id === b.id || sameBook(n, b)); if (x) same.set(b.id, x.id); else newBooks.push(b) }
  const to = (id: string) => same.get(id) ?? id, have = new Set(now.moments.map((m) => m.id)), times = new Set(now.sessions.map((s) => `${s.book} ${s.start}`))
  const newMoments = old.moments.filter((m) => !have.has(m.id)).map((m) => ({ ...m, book: to(m.book) })), sessions = old.sessions.map((s) => ({ ...s, book: to(s.book) })).filter((s) => !times.has(`${s.book} ${s.start}`))
  const newRooms = (old.rooms ?? []).filter((r) => !(now.rooms ?? []).some((x) => x.id === r.id)).map((r) => ({ ...r, book: to(r.book) }))
  return { newRooms, books: [...now.books, ...newBooks], moments: [...now.moments, ...newMoments], sessions: [...now.sessions, ...sessions].sort((a, b) => a.start - b.start), newBooks, newMoments }
}
/** Every note as plain text, book by book, in reading order. */
export function notesText(books: Book[], notes: (id: string) => Moment[], place: (m: Moment) => number): string {
  return books.map((b) => ({ b, ms: notes(b.id) })).filter((x) => x.ms.length).map(({ b, ms }) => [`# ${b.title}`, b.author, ...ms.map((m) => [m.spot && '(On a picture)', m.quote && `> ${m.quote.replace(/\s+/g, ' ').trim()}`, m.kind === 'mark' ? '' : m.text || '(A recording without words)', `${place(m)}% in, ${new Date(m.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`].filter(Boolean).join('\n\n'))].filter(Boolean).join('\n\n')).join('\n\n\n') + '\n'
}
export const sendNotes = (t: string) => hand(`Storeys notes ${day()}.txt`, new Blob([t], { type: 'text/plain' }))
