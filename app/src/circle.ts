// The rules of reading together. No browser or network code in here, so every rule can be tested.
import { pickOf, sameBook, type Book, type Moment, type Spot } from './core'

/** What somebody's copy of the book is, for checking that two people read the same one. */
export interface Copy { title: string; author: string; chars: number; words: number; print?: string; /** the file of a free classic, which can be added without looking for it */ classic?: string }
/** Where somebody is in the book. `p` is the page they're on and `f` the furthest they've read, both 0 to 1. */
export interface Here { p: number; f: number; r: boolean; at: number; tz: number; /** they'd rather not say where */ hid?: boolean }
export interface Person { id: string; name: string; charm: string; tz: number | null; copy: Copy | null; joined: number; on: boolean; here: Here | null; /** when they finished the book */ done?: number; left?: boolean }
/** A note by somebody else. It has its place in this reader's own copy, and `from` is its place in theirs. */
export interface Theirs extends Moment { by: string; from: { section: number; start: number; end: number; o: number; c: [chars: number, words: number, print?: string] }; /** which copy its place was worked out for */ fit?: string; /** only roughly here, because the copies differ */ rough?: boolean; /** when it was first seen on its page */ open?: number; sound?: 'here' | 'gone' }
export interface Feel { id: string; to: string; as: string; by: string }
export interface Plan { p: number; label: string; day: string; set: number; by: string }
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
}

export const FEELS = ['Me too', 'Love this', 'Ha!', 'Tell me more']
/** Everyone's colour: the card, the line on a light page, and the line on a dark one. The reader's own notes stay lavender. */
export const TINTS: { card: string; line: string; dark: string; pen: [light: string, dark: string] }[] = [
  { card: '#8FE3C8', line: '#0B8068', dark: '#5FD9BE', pen: ['#C4F2E4', '#1E5E50'] }, { card: '#FFC08A', line: '#B4540A', dark: '#FFB273', pen: ['#FFE1C4', '#6E431D'] }, { card: '#9ED8FF', line: '#1669A8', dark: '#7CC7FA', pen: ['#D2ECFF', '#1F4C6E'] },
  { card: '#D6E37A', line: '#66700B', dark: '#CBDB62', pen: ['#EDF3BE', '#4C531C'] }, { card: '#FFB3CF', line: '#B02A62', dark: '#FF9DC1', pen: ['#FFDDE9', '#6B2B47'] }, { card: '#E9D2A2', line: '#7F611B', dark: '#E3C686', pen: ['#F5E8CD', '#574626'] }, { card: '#B9C4FF', line: '#4051B5', dark: '#A7B4FF', pen: ['#DEE3FF', '#363F72'] },
]
/** Everyone but me, in the order they came. Someone who left keeps their colour, because their notes may still be here. */
export const others = (r: Room) => r.people.filter((p) => p.id !== r.me).sort((a, b) => a.joined - b.joined)
export const here = (r: Room) => others(r).filter((p) => !p.left)
export const tintOf = (r: Room, by: string) => TINTS[Math.max(0, others(r).findIndex((p) => p.id === by)) % TINTS.length]!
export const personOf = (r: Room, id: string) => r.people.find((p) => p.id === id)
export const nameOf = (r: Room, id: string) => personOf(r, id)?.name || 'Your reader'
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
