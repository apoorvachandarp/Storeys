// The rules of reading together. No browser or network code in here, so every rule can be tested.
import { readDress, type Dress } from './charm'
import { pickOf, sameBook, type Book, type Moment, type Spot } from './core'

/** What somebody's copy of the book is, for checking that two people read the same one. */
export interface Copy { title: string; author: string; chars: number; words: number; print?: string; /** the file of a free classic, which can be added without looking for it */ classic?: string }
/** Where somebody is in the book. `p` is the page they're on and `f` the furthest they've read, both 0 to 1. */
export interface Here { p: number; f: number; r: boolean; at: number; tz: number; /** they'd rather not say where */ hid?: boolean }
export interface Person { id: string; name: string; charm: string; /** its colours and shape, when they aren't the usual ones */ look?: Dress; tz: number | null; copy: Copy | null; joined: number; on: boolean; here: Here | null; /** when they finished the book */ done?: number; left?: boolean; /** keys only they have. The same key in two books means it's the same person. */ keys?: string[]; /** the days they read this book, by their own calendar */ days?: string[]; /** they're still here, but read this book somewhere else now, or not with others at all */ moved?: boolean; /** who they are in the club's hall */ as?: string; /** their colour in the whole club */ tint?: number; /** false when they left their notes behind on the way here */ bring?: boolean }
/** A note by somebody else. It has its place in this reader's own copy, and `from` is its place in theirs. */
export interface Theirs extends Moment { by: string; from: { section: number; start: number; end: number; o: number; c: [chars: number, words: number, print?: string] }; /** which copy its place was worked out for */ fit?: string; /** only roughly here, because the copies differ */ rough?: boolean; /** when it was first seen on its page */ open?: number; sound?: 'here' | 'gone' }
export interface Feel { id: string; to: string; as: string; by: string }
export interface Plan { p: number; label: string; day: string; set: number; by: string }
/** A friend would like to read another book. It comes inside a book that's already shared, so it needs no link. */
export interface Ask { /** where the new room is */ id: string; by: string; secret: string; copy: Copy; /** it's for a book club, and this is its name */ club?: string; /** the club is there already. Otherwise it's the book they share, and it waits for a yes. */ join?: boolean; /** the way into the club's hall, when this isn't it */ hall?: string; /** false when the notes of whoever asks stay behind */ bring?: boolean }
export interface Room {
  /** its address on the relay */ id: string; secret: string; me: string; token: string; own: string
  /** the book on this device, empty until it's been added */ book: string; copy: Copy
  who: 'one' | 'few' | 'self'; gift?: boolean; maker: string; seats: number; made: number
  /** which life of the room on the relay this is, and how much of it has been read */ born: number; seq: number
  people: Person[]; notes: Theirs[]; feels: Feel[]; plans: Plan[]
  /** waiting to be sent, by their ids */ dirty: string[]; /** recordings the relay already has */ up: string[]; /** recordings still to be fetched */ want: string[]; /** has to be made on the relay first */ make?: boolean
  /** new notes are shared, unless the reader last chose otherwise */ share: boolean; /** notes by others show on the page */ show: boolean; /** others see where I am */ place: boolean; paused?: boolean
  /** the same reader has this book on another device */ mine?: boolean; /** when I was last somewhere on this device, by the relay's clock */ readAt: number; /** where I was on another device, kept until the book is here too */ last?: Here
  asked: number; leaving?: 'keep' | 'take'; left?: number
  /** the room it was asked for in, so both belong to the same friend */ pal?: string; /** the friend has been asked, and hasn't joined yet */ asking?: boolean; /** what the friend would like to read next */ asks?: Ask[]
  /** the reader said this is the same friend as in that room */ same?: string; /** asks that were turned down, and rooms of someone else with the same name */ no?: string[]; /** the friend's colour, the same in all their books */ tint?: number
  /** the reader's own keys, each signed for this room */ proof?: [key: string, sign: string][]; /** the days the reader read this book */ days?: string[]; /** what a book club is called */ club?: string; /** the friendship is over. Only notes that were kept are still here. */ over?: boolean
  /** a club that waits for a yes from the friend in this room */ from?: string; /** the reader starts afresh in it */ fresh?: boolean
  /** the book went on to this club. What's left is the thread between two friends, for asking about the next book. */ moved?: string; /** what I shared here, taken off the relay once both have moved */ old?: string[]
  /** For a book club, `moved` can also be the room's own id: I've stopped reading its book, and I'm still in the club. */
  /** the club's first room, where everyone meets and books are put up. It's left out in the hall itself. */ hall?: string; /** the others in the club can see this book */ posted?: boolean; /** being made. The book is still where it was. */ draft?: boolean
  /** friends who are invited to this club, by the room we share */ calls?: string[]; /** what I had shared before comes along, or not */ bring?: boolean; /** notes I had opened before their writer took them somewhere else */ opened?: Record<string, number>
}

export const FEELS = ['Me too', 'Love this', 'Ha!', 'Tell me more']
/** Everyone's colour: the card, the line on a light page, and the line on a dark one. The reader's own notes stay lavender. */
export const TINTS: { card: string; line: string; dark: string; pen: [light: string, dark: string] }[] = [
  { card: '#8FE3C8', line: '#0B8068', dark: '#5FD9BE', pen: ['#C4F2E4', '#1E5E50'] }, { card: '#FFC08A', line: '#B4540A', dark: '#FFB273', pen: ['#FFE1C4', '#6E431D'] }, { card: '#9ED8FF', line: '#1669A8', dark: '#7CC7FA', pen: ['#D2ECFF', '#1F4C6E'] },
  { card: '#D6E37A', line: '#66700B', dark: '#CBDB62', pen: ['#EDF3BE', '#4C531C'] }, { card: '#FFB3CF', line: '#B02A62', dark: '#FF9DC1', pen: ['#FFDDE9', '#6B2B47'] }, { card: '#E9D2A2', line: '#7F611B', dark: '#E3C686', pen: ['#F5E8CD', '#574626'] }, { card: '#B9C4FF', line: '#4051B5', dark: '#A7B4FF', pen: ['#DEE3FF', '#363F72'] },
]
/** Everyone but me, in the order they came. Someone who left keeps their colour, because their notes may still be here. */
export const others = (r: Room) => r.people.filter((p) => p.id !== r.me).sort((a, b) => a.joined - b.joined)
/** Everyone who hasn't left the room, whether or not they read its book. */
export const there = (r: Room) => others(r).filter((p) => !p.left)
/** Everyone who reads this book here. */
export const here = (r: Room) => there(r).filter((p) => !p.moved || !!r.moved)
export const tintOf = (r: Room, by: string) => TINTS[(personOf(r, by)?.tint ?? Math.max(0, others(r).findIndex((p) => p.id === by)) + (r.who === 'one' ? r.tint ?? 0 : 0)) % TINTS.length]!
export const personOf = (r: Room, id: string) => r.people.find((p) => p.id === id)
export const nameOf = (r: Room, id: string) => personOf(r, id)?.name || 'Your reader'
/** The other one in a book for two. Someone who left still counts until somebody else has come. */
export const mate = (r: Room) => here(r)[0] ?? others(r).at(-1)
/** Books shared with the same friend belong together: one was asked for inside the other, or the friend has the same key in both. The oldest comes first. */
export function circles(rooms: Room[]): Room[][] {
  let all: { ids: Set<string>; keys: Set<string>; rooms: Room[] }[] = []
  for (const r of rooms.filter((x) => x.who === 'one').sort((a, b) => a.made - b.made)) {
    const now = { ids: new Set([r.id, ...(r.pal ? [r.pal] : []), ...(r.same ? [r.same] : [])]), keys: new Set(mate(r)?.keys), rooms: [r] }, same = all.filter((c) => [...now.ids].some((x) => c.ids.has(x)) || [...now.keys].some((x) => c.keys.has(x)))
    if (!same.length) { all.push(now); continue }
    const [first, ...rest] = same; for (const c of [...rest, now]) { c.ids.forEach((x) => first!.ids.add(x)); c.keys.forEach((x) => first!.keys.add(x)); first!.rooms.push(...c.rooms) }
    all = all.filter((c) => !rest.includes(c))
  }
  return all.map((c) => c.rooms.sort((a, b) => a.made - b.made))
}
/** Every book of a club is a room of its own. They belong together through its first one, which comes first. */
export function crews(rooms: Room[]): Room[][] {
  const all = new Map<string, Room[]>(); for (const r of [...rooms].sort((a, b) => a.made - b.made)) if (r.who === 'few') { const k = r.hall ?? r.id; all.set(k, [...(all.get(k) ?? []), r]) }
  return [...all.values()].map((l) => l.sort((a, b) => Number(!!a.hall) - Number(!!b.hall)))
}
/** Which notes come along when a book moves. Everybody decides about their own, and an answer only goes with what it answers. */
export function goes(mine: Pick<Moment, 'id' | 're'>[], theirs: Pick<Moment, 'id' | 're'>[], bring: boolean, they: boolean): Set<string> {
  const all = new Map([...mine.map((m) => [m.id, { m, ok: bring }] as const), ...theirs.map((m) => [m.id, { m, ok: they }] as const)])
  const ok = (id: string) => { let x = all.get(id); for (let i = 0; x && i < 50; i++) { if (!x.ok) return false; x = x.m.re ? all.get(x.m.re) : undefined } return true }
  return new Set([...all.keys()].filter(ok))
}
/** A book that somebody put up in the club's hall: `book-<room>-<who>`. Everyone who reads it says so, so it can be found for as long as anyone does. */
export const bookId = (room: string, who: string) => `book-${room}-${who}`
export const bookAt = (id: string) => /^book-([\w-]{22})-[\w-]+$/.exec(id)?.[1]
/** Every friend gets a colour of their own and keeps it, whichever book it is. With more than seven friends, colours come round again. */
export function paint(all: Room[][]) {
  const used = new Set<number>()
  for (const c of all) {
    const had = c.map((r) => r.tint).find((t) => t !== undefined && !used.has(t)); let t = had ?? TINTS.findIndex((_, i) => !used.has(i)); if (t < 0) t = c[0]!.tint ?? all.indexOf(c) % TINTS.length
    used.add(t); for (const r of c) r.tint = t
  }
}
/** The last seven days, today last, and whether both read on each of them. */
export function together7(mine: string[], theirs: string[], now: number, key: (t: number) => string): boolean[] {
  const d = new Date(now); return Array.from({ length: 7 }, (_, i) => { const k = key(+new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6 + i, 12)); return mine.includes(k) && theirs.includes(k) })
}
/** Keeps things that stand above each other at least `gap` apart, as near as possible to where they'd like to be. */
export function apart(want: number[], gap: number, top = Infinity): number[] {
  const out = [...want], order = want.map((_, i) => i).sort((a, b) => want[a]! - want[b]!); let last = -Infinity, next = top + gap
  for (const i of order) last = out[i] = Math.max(out[i]!, last + gap)
  for (const i of order.reverse()) next = out[i] = Math.min(out[i]!, next - gap)
  return out
}
/** “Maya”, “Maya and Sam”, or “Maya, Sam and 2 more”. */
export const named = (names: string[], most = 2) => { const n = names.filter(Boolean); if (n.length <= 1) return n[0] ?? ''; if (n.length <= most) return `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; return `${n.slice(0, most).join(', ')} and ${n.length - most} more` }
export const withWhom = (r: Room) => (r.who === 'self' ? 'your other device' : named(here(r).map((p) => p.name)) || (r.gift ? 'someone' : 'no one yet'))
export const shareWith = (r: Room) => (here(r).length === 1 ? here(r)[0]!.name : here(r).length ? 'everyone' : 'them')
/** Reading right now, as far as anyone can tell. */
export const readingNow = (p: Person, now: number) => p.on && !!p.here?.r && now - p.here.at < 5 * 60000

/** Where a note is in this reader's copy, as a position in the whole book. */
export const placeOf = (sections: number[], m: { section: number; start: number }) => sections.slice(0, m.section).reduce((a, n) => a + n, 0) + m.start
/** What keeps a note closed: the page hasn't been read yet, a question hasn't been answered, or the book isn't finished. Nothing else does. */
export function sealed(n: Theirs, at: number, me: { far: number; done: boolean; answered: number[] }): '' | 'page' | 'answer' | 'end' {
  if (n.ask !== undefined) return me.answered.includes(n.ask) ? '' : 'answer'
  if (n.last) return me.done ? '' : 'end'
  return n.open || me.done || at < me.far ? '' : 'page'
}
/** The notes that open because this page is being read. */
export const opens = (notes: Theirs[], at: (n: Theirs) => number, page: { start: number; end: number }) => notes.filter((n) => !n.open && n.ask === undefined && !n.last && at(n) >= page.start && at(n) < page.end)

/** Two people stopped at the same words: they share at least half of the shorter choice. */
export function sameLine(a: Moment, b: Moment): boolean {
  if (a.section !== b.section || a.spot || b.spot || a.id === b.id || a.re || b.re) return false
  const both = Math.min(a.end, b.end) - Math.max(a.start, b.start); return both > 0 && both * 2 >= Math.min(a.end - a.start, b.end - b.start)
}
/** Notes in the order they're met, with every answer right after what it answers. */
export function inOrder<T extends Moment>(list: T[], at: (m: T) => number): T[] {
  const ids = new Set(list.map((m) => m.id)), root = (m: T): string => { let x = m; for (let i = 0; i < 20 && x.re && ids.has(x.re); i++) x = list.find((y) => y.id === x.re)!; return x.id }
  const roots = new Map(list.map((m) => [m.id, list.find((x) => x.id === root(m))!]))
  return [...list].sort((a, b) => { const x = roots.get(a.id)!, y = roots.get(b.id)!; return x === y ? (a === x ? -1 : b === x ? 1 : a.at - b.at) : at(x) - at(y) || x.at - y.at })
}

/** Everyone gets the same questions in the same order without anyone sending them: the room's own name decides. */
export const questionNo = (room: string, n: number, of: number) => (pickOf(room) + n * 7) % of
/** The question that's open now: the first one not everybody has answered. `asked` is as far as this reader has moved on. */
export function askNow(r: Room, answered: number[]): { n: number; mine: boolean; waiting: Person[] } {
  const all = here(r); let n = r.asked
  const who = (k: number) => all.filter((p) => !r.notes.some((x) => x.by === p.id && x.ask === k))
  return { n, mine: answered.includes(n), waiting: who(n) }
}
/** The plan that was made last, whoever made it. */
export const planOf = (r: Room) => [...r.plans].sort((a, b) => b.set - a.set)[0]
/** “today”, “tomorrow”, “Sunday” or “12 January”. */
export function dayText(day: string, now: number): string {
  const [y, m, d] = day.split('-').map(Number), at = new Date(y!, m! - 1, d!), t = new Date(now), n = Math.round((+at - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 && n < 7 ? at.toLocaleDateString('en-GB', { weekday: 'long' }) : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

// ---- finding a place in another copy
export const fitKey = (b: Pick<Book, 'id' | 'chars' | 'words'>, c: Theirs['from']['c']) => `${b.id} ${b.chars} ${c[0]} ${c[1]}`
export const sameCopy = (b: Pick<Book, 'chars' | 'words' | 'print'>, c: Theirs['from']['c']) => sameBook(b, { chars: c[0], words: c[1], print: c[2] })
/** Turns a position in the whole book into a part and a place in it. */
export function splitPlace(sections: number[], at: number): { section: number; start: number } {
  let i = 0; at = Math.max(0, at); while (i < sections.length - 1 && (at >= sections[i]! || !sections[i])) { at -= sections[i]!; i++ }
  return { section: i, start: Math.max(0, Math.min(at, Math.max(0, (sections[i] ?? 1) - 1))) }
}

// ---- reading what arrives. It comes from someone else's device, so nothing in it is taken for granted.
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x), txt = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : ''), part = (x: unknown) => (num(x) ? Math.max(0, Math.min(1, x)) : 0), whole = (x: unknown) => (num(x) ? Math.max(0, Math.round(x)) : 0)
/** Text for a name: one line, no marks that turn writing around. */
export const cleanName = (x: unknown, n = 24) => txt(x, 200).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
export const goodId = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(x)
export const readCopy = (x: any): Copy | null => (x && num(x.chars) && x.chars > 0 && num(x.words) ? { title: cleanName(x.title, 200) || 'Untitled', author: cleanName(x.author, 200), chars: whole(x.chars), words: whole(x.words), ...(typeof x.print === 'string' && { print: txt(x.print, 100) }), ...(typeof x.classic === 'string' && /^[a-z-]{2,30}$/.test(x.classic) && { classic: x.classic }) } : null)
export const readHere = (x: any, at: number): Here | null => (x ? { p: part(x.p), f: part(x.f), r: x.r === true, at, tz: num(x.tz) ? Math.max(-900, Math.min(900, x.tz)) : 0, ...(x.hid === true && { hid: true }) } : null)
export function readNote(id: string, by: string, x: any): Theirs | null {
  const m = x?.m; if (!goodId(id) || !m || !['voice', 'text', 'mark'].includes(m.kind) || ![m.section, m.start, m.end, m.at].every(num)) return null
  const spot: Spot | undefined = m.spot && num(m.spot.x) && num(m.spot.y) ? { x: part(m.spot.x), y: part(m.spot.y) } : undefined, section = whole(m.section), start = whole(m.start), end = Math.max(start + 1, whole(m.end)), c = Array.isArray(x.c) ? x.c : []
  return { id, by, book: '', section, start, end, quote: txt(m.quote, 4000), before: txt(m.before, 80), after: txt(m.after, 80), kind: m.kind, text: txt(m.text, 12000), state: ['waiting', 'failed'].includes(m.state) ? m.state : 'done', at: whole(m.at), relived: 0,
    ...(num(m.seconds) && { seconds: Math.min(36000, m.seconds) }), ...(Array.isArray(m.levels) && { levels: m.levels.slice(0, 60).map(part) }), ...(spot && { spot }), ...(goodId(x.re) && { re: x.re }), ...(num(x.ask) && { ask: whole(x.ask) }), ...(x.last === true && { last: true }),
    from: { section, start, end, o: part(x.o), c: [whole(c[0]), whole(c[1]), ...(typeof c[2] === 'string' ? [txt(c[2], 100)] : [])] as Theirs['from']['c'] } }
}
export const readPlan = (by: string, x: any): Plan | null => (x && /^\d{4}-\d\d-\d\d$/.test(x.day) && num(x.p) ? { p: part(x.p), label: cleanName(x.label, 120), day: x.day, set: whole(x.set), by } : null)
export const readFeel = (id: string, by: string, x: any): Feel | null => (x && goodId(x.to) && FEELS.includes(x.as) ? { id, to: x.to, as: x.as, by } : null)
export const readAsk = (id: string, by: string, x: any): Ask | null => { const copy = readCopy(x?.copy), at = id.slice(5); return copy && goodId(at) && /^[\w-]{22}$/.test(x.secret) ? { id: at, by, secret: x.secret, copy, ...(typeof x.club === 'string' && { club: cleanName(x.club, 30), ...(x.join === true && { join: true }), ...(typeof x.hall === 'string' && /^[\w-]{22}$/.test(x.hall) && { hall: x.hall }) }), ...(x.bring === false && { bring: false }) } : null }
export const readDays = (x: unknown): string[] | undefined => (Array.isArray(x) ? x.filter((d) => typeof d === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(d)).slice(-14) : undefined)
/** A shared book from a backup. Its notes go through the same checks as when they first arrived. */
export function goodRoom(r: any): Room | null {
  const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x), str = (x: unknown) => typeof x === 'string'
  if (!r || ![r.id, r.secret, r.me].every(goodId) || !['one', 'few', 'self'].includes(r.who) || ![r.made, r.born, r.seq, r.seats].every(num) || ![r.people, r.notes, r.feels, r.plans, r.dirty, r.up].every(Array.isArray)) return null
  const copy = readCopy(r.copy); if (!copy) return null
  const notes = r.notes.flatMap((n: any) => { const x = goodId(n?.by) && readNote(n.id, n.by, { m: { ...n, ...n.from }, o: n.from?.o, c: n.from?.c, re: n.re, ask: n.ask, last: n.last }); return x ? [{ ...x, ...(num(n.open) && { open: n.open }), ...(['here', 'gone'].includes(n.sound) && { sound: n.sound }) }] : [] })
  const list = (x: unknown): any[] => (Array.isArray(x) ? x : []), id = (x: unknown) => (goodId(x) ? (x as string) : undefined), keys = (x: unknown) => list(x).filter((k) => str(k) && k.length < 300).slice(0, 8)
  return { ...r, copy, notes, book: str(r.book) ? r.book : '', want: list(r.want), people: r.people.filter((p: any) => goodId(p?.id) && str(p.name)).map((p: any) => ({ ...p, charm: str(p.charm) ? p.charm : 'cat', look: readDress(p.look), on: false, keys: keys(p.keys), days: readDays(p.days), as: id(p.as), tint: num(p.tint) && p.tint >= 0 ? Math.floor(p.tint) : undefined })),
    from: id(r.from), hall: id(r.hall), draft: undefined, posted: undefined, calls: list(r.calls).filter(goodId), bring: r.bring === false ? false : undefined, opened: r.opened && typeof r.opened === 'object' ? Object.fromEntries(Object.entries(r.opened).filter(([k, t]) => goodId(k) && num(t))) as Record<string, number> : undefined, moved: id(r.moved), old: list(r.old).filter(goodId), pal: id(r.pal), same: id(r.same), asking: r.asking === true, no: list(r.no).filter(goodId), asks: list(r.asks).flatMap((a: any) => readAsk(`next-${a?.id}`, String(a?.by), a) ?? []), tint: num(r.tint) && r.tint >= 0 ? Math.floor(r.tint) % TINTS.length : undefined,
    proof: Array.isArray(r.proof) ? r.proof.filter((p: any) => Array.isArray(p) && p.length === 2 && p.every(str)).slice(-8) : undefined, days: readDays(r.days), club: str(r.club) ? cleanName(r.club, 30) || undefined : undefined }
}
