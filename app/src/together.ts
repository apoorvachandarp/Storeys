// Reading together: what is shared with whom, and how it gets there. The rules are in circle.ts, the locks in lock.ts and the connection in wire.ts.
import { Share } from '@capacitor/share'
import { dayKey, sameBook, signName, windowOf, type Book, type Moment } from './core'
import { S, addBook, bookOf, charmIds, comeBack, count, dropAudio, fileOf, go, leave, offsetOf, reader, refresh, removeQuietly, save, say, set, shelf, showMoment, startAfresh, update, visit } from './app'
import { askNow, bookAt, bookId, circles, crews, dayText, fitKey, goes, goodId, here, inOrder, mate, nameOf, opens, others, paint, personOf, placeOf, planOf, readAsk, readCopy, readDays, readFeel, readHere, readNote, readPlan, readingNow, sameCopy, sameLine, sealed, shareWith, splitPlace, there, tintOf, together7, withWhom, cleanName, type Ask, type Copy, type Here, type Person, type Room, type Theirs } from './circle'
import { placeIn, type OnPage } from './engine'
import { addressOf, deviceLink, inviteLink, keyOf, lock, lockUp, newSelf, openUp, random, readInvite, unlock, vouch, vouched, type Invite, type Self } from './lock'
import { readDress, type Dress } from './charm'
import { CHARMS, CLASSICS } from './theme'
import { audioName, recording } from './voice'
import { APPLE, HOMESCREEN, isDesk, isPhone, store } from './store'
import { Line, RELAY, SITE, ask } from './wire'

/** Only when there's a relay to talk to. */
export const CAN = !!RELAY
/** The charm for two can only be earned where reading together works. */
export const charmList = () => (CAN ? CHARMS : CHARMS.filter((c) => c.id !== 'lovebirds'))
export interface Inviting { book: string; who: Room['who']; /** the name of a book club */ club: string; gift: boolean; old: boolean; /** from the first page again */ fresh: boolean; /** what was shared with somebody before comes along */ bring: boolean; /** a friend to invite once it's a club, by the room we share */ call?: string; busy: boolean; room: string; link: string; why: string }
export interface Host { name: string; charm: string; look?: Dress; copy: Copy; who: Room['who']; club: string; gift: boolean; tz: number | null }
export interface Joining { invite: Invite; state: 'look' | 'ready' | 'full' | 'gone' | 'off' | 'busy' | 'browser'; host: Host | null; /** from the first page again */ fresh?: boolean }

// ---- which rooms there are
const inRoom = (id: string) => S.rooms.find((r) => r.id === id)
export const live = (r: Room) => !r.left && !r.leaving
export const rooms = () => (CAN ? S.rooms.filter((r) => live(r) && !r.from && !r.draft) : [])
/** The room for a book. A book has one at a time. */
export const roomOf = (book: string) => (book ? rooms().find((r) => r.book === book) : undefined)
/** The friend took the book somewhere else, and I haven't put it away yet. Nothing new is shared here. */
export const stood = (r: Room) => r.who === 'one' && !r.moved && there(r).length > 0 && !here(r).length
/** With other people in mind, not just the reader's own devices. */
export const sharedOf = (book: string) => { const r = roomOf(book); return r && r.who !== 'self' && !stood(r) ? r : undefined }
/** My copy of a book: the very same text, or at least one with the same name. */
export const mineOf = (c: Copy) => sameHere(c) ?? alike(c)
const around = (book: string) => S.rooms.filter((r) => r.book === book && !r.leaving && !r.from && !r.draft)
/** Finished together. It stays on the friend's street, even after someone has stopped sharing it. */
const kept = (r: Room) => r.who === 'one' && !!r.left && !r.leaving && !r.over && !!bookOf(r.book)?.finishedAt && others(r).some((p) => p.done)
/** The one that's open on the Friends page. There's always one. */
export const chosen = () => { const r = CAN ? S.rooms.find((x) => x.id === S.rsel && !x.draft && (live(x) || kept(x))) : undefined; if (r?.moved) return (r.who === 'few' ? clubOf(r) : friendOf(r))?.last ?? r; return r ?? friends()[0]?.last ?? clubs()[0]?.last }
const touched = (r: Room) => Math.max(r.made, r.readAt, bookOf(r.book)?.openedAt ?? 0)
const answered = (r: Room) => S.moments.filter((m) => m.room === r.id && m.ask !== undefined).map((m) => m.ask!)
const state = (r: Room) => { const b = bookOf(r.book); return { far: b?.far ?? 0, done: !!b && (b.status === 'finished' || !!b.finishedAt), answered: answered(r) } }
const atOf = (r: Room, n: Moment) => { const b = bookOf(r.book); return b ? placeOf(b.sections, n) : 0 }

// ---- friends and book clubs
export interface Friend {
  /** the books you share */ rooms: Room[]; /** those, and threads left over from books that went to a club */ all: Room[]; /** the book last read by either of them */ last: Room; /** who it is, once they've opened an invite */ p?: Person; name: string; charm: string; look?: Dress; tint: string
  /** the book they're reading right now */ now?: Room; /** books they'd like to read with you */ asks: { in: Room; a: Ask }[]; news: Theirs[]; /** they've left every book */ ended: boolean
}
export const titleOf = (c: { title: string; author: string }) => signName(c.title, c.author)
const recent = (r: Room) => Math.max(touched(r), mate(r)?.here?.at ?? 0)
/** Everyone you read with, one entry per person however many books there are. Whoever is reading now comes first, then whoever is waiting for you. */
export function friends(): Friend[] {
  if (!CAN) return []; const t = Date.now(), all = circles(S.rooms.filter((r) => r.who === 'one' && !r.over && (live(r) || kept(r)))); paint(all)
  const list = all.map((l): Friend => {
    const books = l.filter((r) => !r.moved), by = [...(books.length ? books : l)].sort((a, b) => recent(b) - recent(a)), met = [...l].sort((a, b) => recent(b) - recent(a)).filter((r) => mate(r)?.name), r = met[0], p = r && mate(r)
    return { rooms: books, all: l, last: by.find((x) => !kept(x)) ?? by[0]!, p, name: p?.name ?? (by[0]!.gift ? 'Your gift' : 'Your invite'), charm: p?.charm ?? 'cat', look: p?.look, tint: tintOf(l[0]!, mate(l[0]!)?.id ?? '').card, now: books.find((x) => { const m = mate(x); return live(x) && m && readingNow(m, t) }), asks: l.flatMap((x) => (there(x).length ? x.asks ?? [] : []).map((a) => ({ in: x, a }))), news: l.flatMap((x) => missed(x.book)), ended: !!p && !l.some((x) => live(x) && (there(x).length || !others(x).length)) }
  })
  const rank = (f: Friend) => (f.now ? 0 : f.asks.length ? 1 : f.news.length ? 2 : f.p ? 3 : 4); return list.sort((a, b) => rank(a) - rank(b) || recent(b.last) - recent(a.last))
}
export const friendOf = (r: Room) => friends().find((f) => f.all.includes(r))
export interface Club {
  /** Where the members meet, and where books are put up. It's the club's first book, and stays when that one is done. A second device may only have a single book. */ hall?: Room
  /** the books I read with them */ rooms: Room[]; all: Room[]; /** the book last read */ last: Room; name: string; /** everybody else in it */ them: Person[]; now?: Room; /** books somebody has put up */ asks: { in: Room; a: Ask }[]; /** the club's other books, which I don't read */ rest: { in: Room; a: Ask }[]; news: Theirs[]
}
export const hallOf = (r: Room) => (r.who !== 'few' ? undefined : r.hall ? S.rooms.find((x) => x.id === r.hall && live(x)) : r)
/** The club's books that I'm not in, each of them once. */
function offers(hall: Room): Ask[] {
  const out: Ask[] = [], mine = S.rooms.filter((x) => live(x) && !x.moved && (x === hall || x.hall === hall.id))
  for (const a of [...(hall.moved ? [{ id: hall.id, by: hall.maker, secret: hall.secret, copy: hall.copy }] : []), ...(hall.asks ?? [])]) if (!out.some((x) => x.id === a.id) && !mine.some((x) => x.id === a.id || sameBook(x.copy, a.copy))) out.push(a)
  return out
}
const wants = (hall: Room) => offers(hall).filter((a) => a.id !== hall.id && !hall.no?.includes(a.id))
export function clubs(): Club[] {
  return crews(rooms()).map((all): Club => {
    const hall = all.find((r) => !r.hall), books = all.filter((r) => !r.moved), last = [...(books.length ? books : all)].sort((a, b) => touched(b) - touched(a))[0]!, asks = hall ? wants(hall) : [], list = (l: Ask[]) => l.map((a) => ({ in: hall!, a }))
    return { hall, rooms: books, all, last, name: clubName(hall ?? last), them: there(hall ?? last), now: books.find((r) => here(r).some((p) => readingNow(p, Date.now()))), asks: list(asks), rest: hall ? list(offers(hall).filter((a) => !asks.includes(a))) : [], news: books.flatMap((r) => missed(r.book)) }
  }).sort((a, b) => touched(b.last) - touched(a.last))
}
export const clubOf = (r: Room) => clubs().find((c) => c.all.includes(r))
export const clubName = (r: Room) => { const h = hallOf(r) ?? r; return h.club || r.club || `${titleOf(h.copy)} club` }
/** Where a book is shared now, for a list to choose from. */
export const whereNow = (book: string) => { const r = sharedOf(book); return !r ? '' : r.who === 'few' ? `in ${clubName(r)}` : here(r)[0]?.name ? `with ${here(r)[0]!.name}` : 'in an open invite' }
/** What I've shared of a book in the place where it is now. */
export const sharedNotes = (r: Room) => S.moments.filter((m) => m.room === r.id && m.kind !== 'mark').length
/** What a friend is up to, in one line. */
export function doing(f: Friend): string {
  const r = f.last, t = titleOf(r.copy), p = mate(r), n = f.news.length; if (!f.p) return `To ${t}, not opened yet`; if (f.ended) return 'Doesn’t read with you any more'
  if (f.now) return `Reading ${titleOf(f.now.copy)} now${n ? `, and left you ${n === 1 ? 'a note' : `${n} notes`}` : ''}`; if (f.asks.length) { const a = f.asks[0]!.a, x = titleOf(a.copy); return a.club === undefined ? `Wants to read ${x} with you` : a.join ? `Invites you to ${a.club || 'a book club'}` : `Wants to make ${x} a book club` } if (!f.rooms.length) return 'No books together just now'; if (n) return n === 1 ? 'Left you a note' : `Left you ${n} notes`
  if (p?.done && bookOf(r.book)?.finishedAt) return `You both finished ${t}`; if (r.asking) return `Asked to read ${t}`; if (r.paused) return `${t} is paused`; if (!here(r).length && !kept(r)) return `Has left ${t}`
  if (p?.done) return `Finished ${t}`
  return p?.here && !p.here.hid && p.here.p > 0.004 ? `${Math.round(100 * p.here.p)}% into ${t}` : p?.here && !p.here.hid ? `Hasn’t started ${t} yet` : `Reading ${t} with you`
}
/** Two friends with the same name, who may be one and the same. Newer copies of the app work this out by themselves. */
export function twins(): [Friend, Friend] | undefined {
  const l = friends().filter((f) => f.p).sort((a, b) => a.all[0]!.made - b.all[0]!.made), no = (a: Friend, b: Friend) => a.all.some((r) => b.all.some((x) => r.no?.includes(x.id) || x.no?.includes(r.id)))
  for (const a of l) for (const b of l) if (a.all[0]!.made < b.all[0]!.made && a.name.toLowerCase() === b.name.toLowerCase() && !no(a, b)) return [a, b]
}
export function settle([a, b]: [Friend, Friend], same: boolean) { if (same) for (const r of b.all) r.same = a.all[0]!.id; else a.all[0]!.no = [...(a.all[0]!.no ?? []), b.all[0]!.id]; friends(); set({}); void save() }
/** The last seven days, and whether you both read on each of them. */
export const week = (f: Friend) => together7(f.all.flatMap((r) => r.days ?? []), f.all.flatMap((r) => mate(r)?.days ?? []), Date.now(), dayKey)
/** Someone standing outside your building, at the floor they've reached. */
export interface Guest { id: string; name: string; charm: string; look?: Dress; tint: string; at: number; now: boolean; text: string }
/** Someone who'd rather not say where they are isn't shown. */
export const guests = (r: Room | undefined): Guest[] => (!r || r.paused || r.who === 'self' ? [] : (live(r) ? here(r) : others(r)).filter((p) => p.done || (p.here && !p.here.hid)).map((p) => { const at = p.done ? 1 : p.here!.p; return { id: p.id, name: p.name, charm: p.charm, look: p.look, tint: tintOf(r, p.id).card, at, now: live(r) && readingNow(p, Date.now()), text: p.done ? 'Finished' : `${Math.round(100 * at)}%` } }))
/** The windows of a building that hold something by someone else, by number: a note that's open, or one that waits. */
export function theirWindows(b: Book, n = count(b)): Map<number, { tint: string; shut: boolean }> {
  const out = new Map<number, { tint: string; shut: boolean }>(); if (!CAN) return out
  for (const r of around(b.id)) if (r.show) { const me = state(r); for (const x of r.notes) { if (x.ask !== undefined || x.last || x.kind === 'mark') continue; const at = atOf(r, x), shut = !!sealed(x, at, me), w = windowOf(at, b.chars, n); if (!out.has(w) || !shut) out.set(w, { tint: tintOf(r, x.by).card, shut }) } }
  return out
}
/** How many things are waiting for the reader. */
export const waiting = () => rooms().reduce((k, r) => k + missed(r.book).length + (r.who !== 'few' ? r.asks?.length ?? 0 : r.hall ? 0 : wants(r).length), 0)

// ---- notes by others
/** Everything others left that is open now, in the order of the pages. */
export const openNotes = (book: string): Theirs[] => (CAN ? around(book).flatMap((r) => { const me = state(r); return r.notes.filter((n) => n.ask === undefined && !n.last && !sealed(n, atOf(r, n), me)) }) : [])
/** On the page. Hidden while the reader wants to be alone with it. */
export const shownNotes = (book: string) => (around(book).some((r) => r.show) ? openNotes(book) : [])
export const ahead = (book: string) => (CAN ? around(book).reduce((k, r) => { const me = state(r); return k + r.notes.filter((n) => !n.last && sealed(n, atOf(r, n), me) === 'page').length }, 0) : 0)
/** Left on pages that were already read, and not looked at yet. They'd be missed otherwise. */
export const missed = (book: string) => openNotes(book).filter((n) => !n.open)
export const theirNote = (id: string) => { for (const r of S.rooms) { const n = r.notes.find((x) => x.id === id); if (n) return n } }
export const roomBy = (n: Moment) => S.rooms.find((r) => ('by' in n ? r.notes.some((x) => x.id === n.id) : r.id === n.room))
/** Everyone who stopped at the same words as this note, by name. */
export const sameAs = (m: Moment): string[] => {
  const r = roomBy(m) ?? roomOf(m.book); if (!r) return []
  const by = 'by' in m ? (m as Theirs).by : r.me, list = openNotes(m.book).filter((n) => n.by !== by && sameLine(n, m)).map((n) => nameOf(r, n.by))
  if (by !== r.me && S.moments.some((x) => x.book === m.book && x.room === r.id && sameLine(x, m))) list.unshift('you')
  return [...new Set(list)]
}
let blooming = new Set<string>()
export function onPage(book: string): OnPage[] {
  const out = shownNotes(book).map((n) => { const r = roomBy(n)!; return { ...n, tint: tintOf(r, n.by), fresh: blooming.has(n.id) } }); blooming = new Set(); return out
}
/** A page is showing. `reading` is false when the reader only jumped there, so nothing opens too early. */
export function turned(b: Book, p: { start: number; end: number }, reading: boolean) {
  if (!CAN) return false; let any = false
  for (const r of around(b.id)) {
    const me = state(r), now = opens(r.notes, (n) => atOf(r, n), p).filter((n) => reading || !sealed(n, atOf(r, n), me))
    for (const n of now) { n.open = Date.now(); if (r.show) blooming.add(n.id); any = true }
    if (live(r)) { if (reading) { r.readAt = Date.now() + skew; const d = dayKey(Date.now()); if (r.who === 'one' && !r.days?.includes(d)) { r.days = [...(r.days ?? []), d].slice(-14); mark(r, `me-${r.me}`) } } tellPlace(r) }
  }
  if (any) refresh(); return any
}
/** These were read in the list, so they're no longer new. */
export const seen = (l: Theirs[]) => { for (const n of l) n.open ??= Date.now(); set({}); void save() }
/** Goes to a note someone left, and opens it. */
export const see = (n: Theirs) => { n.open ??= Date.now(); const r = roomBy(n); if (r) r.show = true; if (S.tab === 'reader' && S.book === n.book) showMoment(n.id); else visit(n.id) }

// ---- the connections
const lines = new Map<string, Line>(), turns = new Map<string, Promise<unknown>>(), flying = new Map<string, boolean>(), keyring = new Map<string, Promise<{ all: CryptoKey; own: CryptoKey }>>()
const keys = (r: Room) => { let k = keyring.get(r.id); if (!k) keyring.set(r.id, (k = Promise.all([keyOf(r.secret, 'notes'), keyOf(r.own, 'own')]).then(([all, own]) => ({ all, own })))); return k }
export const connected = (r: Room) => !!lines.get(r.id)?.up
/** Told apart from the reader's other devices. Not part of a backup, so a restored library counts as another device. */
const device = () => { let d = localStorage.getItem('storeys-device'); if (!goodId(d)) localStorage.setItem('storeys-device', (d = random(9))); return d! }
/** What happens in a room happens one after the other, in the order it arrived. */
const after = (id: string, f: (r: Room) => unknown) => { const p = (turns.get(id) ?? Promise.resolve()).then(() => { const r = inRoom(id); return r && f(r) }).catch((e) => console.warn('together', e)); turns.set(id, p); return p }
let away = false, gone = 0, inFront = ''
/** The shared book that's being read or looked at. */
const front = () => (S.tab === 'reader' ? roomOf(S.book)?.id : S.tab === 'together' ? chosen()?.id : '') ?? ''
/** Connects a book that's just been opened, in case others had taken its place. */
export const look = () => { const f = CAN && S.ready && !away ? front() : '', fresh = f !== inFront; inFront = f; if (f && fresh && !lines.has(f)) tune() }
/** Opens the connections that are needed and closes the others. */
export function tune() {
  if (!CAN) return
  // At least one book per friend stays connected, because that's where they'd ask for the next one
  const first = new Set(circles(S.rooms.filter(live)).map((c) => [...c].sort((a, b) => touched(b) - touched(a))[0]!.id)), rank = (r: Room) => (r.leaving || r.id === front() ? 0 : first.has(r.id) || r.asking || r.from || r.draft || (r.who === 'few' && !r.hall) ? 1 : r.moved ? 3 : state(r).done && others(r).every((p) => p.done) ? 3 : 2)
  const want = away ? [] : S.rooms.filter((r) => !r.left && (!r.paused || r.leaving)).sort((a, b) => rank(a) - rank(b) || touched(b) - touched(a)).slice(0, 12)
  for (const [id, l] of lines) if (!want.some((r) => r.id === id)) { l.close(); lines.delete(id); forget(id) }
  for (const { id } of want) if (!lines.has(id)) lines.set(id, new Line(id, {
    hi: () => { const r = inRoom(id); return r ? { t: 'hi', v: 1, me: r.me, key: r.token, dev: device(), since: r.seq, born: r.born, ...(r.make && { make: r.seats }) } : null },
    got: (m) => void after(id, (r) => take(r, m)), up: (on) => { if (!on) { forget(id); for (const p of inRoom(id)?.people ?? []) p.on = false } set({}) }, no: (why) => void after(id, (r) => refused(r, why)),
  }))
}
/** This window has been put aside for another one. */
export const rest = () => { away = true; tune() }
const forget = (id: string) => { for (const k of flying.keys()) if (k.startsWith(id)) flying.delete(k) }
export function awake() {
  const now = () => { clearTimeout(gone); if (document.hidden) { for (const r of rooms()) tellPlace(r, true); gone = window.setTimeout(() => { away = true; tune() }, 120000) } else { away = false; tune(); for (const l of lines.values()) l.now(); for (const r of rooms()) tellPlace(r) } }
  if (!CAN) return
  // Somebody closed the app while a room was being made. The book never left its old place.
  S.rooms = S.rooms.filter((r) => !r.draft)
  document.addEventListener('visibilitychange', now); addEventListener('pageshow', now); tune()
  setInterval(() => { if (document.hidden) return; for (const r of rooms()) { tellPlace(r); if (r.dirty.length) void flush(r.id) } if (S.tab === 'together' || S.tab === 'reader') set({}) }, 20000)
  const read = () => { const h = location.hash; if (!/^#(join|device)=/.test(h)) return; history.replaceState(history.state, '', location.pathname + location.search); void openInvite(h) }
  addEventListener('hashchange', read); read()
}

// ---- what arrives
async function take(r: Room, m: any) {
  if (m.t === 'hi') {
    if (Number.isFinite(m.now)) skew = m.now - Date.now()
    // The relay forgot this room, and someone brought it back. Everything of mine goes there again.
    if (r.born && r.born !== m.born) resend(r)
    delete r.make; r.born = m.born; if (r.leaving) return void lines.get(r.id)?.send({ t: 'bye', take: r.leaving === 'take' })
    r.seats = m.seats; r.maker = m.maker; await people(r, m.people); await events(r, m.evs, false); more(r, m)
    told.delete(r.id); tellPlace(r); asking(r); agreed(r); void sign(r); order(r); return
  }
  if (m.t === 'ev') { await events(r, m.evs, !catching.has(r.id)); return more(r, m) }
  if (m.t === 'who') { const was = m.left && personOf(r, m.left); r.seats = m.seats; r.maker = m.maker; await people(r, m.people); if (was && live(r) && !r.moved) quiet(`${was.name || 'Someone'} has left ${r.copy.title}.`); const club = !there(r).length && pending(r); if (club) callOff(club); asking(r); agreed(r); order(r); return done(r) }
  if (m.t === 'here') { await place(r, m.by, m.d, m.at); return set({}) }
  if (m.t === 'ok') { const k = r.id + m.id; if (flying.get(k)) r.dirty = r.dirty.filter((x) => x !== m.id); flying.delete(k); void save(); return void flush(r.id) }
  if (m.t === 'bad') { r.dirty = r.dirty.filter((x) => x !== m.id); flying.delete(r.id + m.id); if (m.why === 'full') say('This book has as many shared notes as it can hold. New ones stay on this device.', 6000); return void save() }
  if (m.t === 'bye') return ended(r)
}
/** “ by Sunday”, or “ today” */
export const by_ = (day: string) => { const t = dayText(day, Date.now()); return /^to/.test(t) ? ` ${t}` : ` by ${t}` }
/** How far this device's clock is from the relay's. */
let skew = 0
const catching = new Set<string>()
const more = (r: Room, m: any) => { if (m.more) { catching.add(r.id); lines.get(r.id)?.send({ t: 'more', since: r.seq }) } else { catching.delete(r.id); void sounds(r.id) } done(r); void flush(r.id) }
const done = (r: Room) => { fit(r); if (S.tab === 'reader' && S.book === r.book && !(S.page && turned(bookOf(r.book)!, S.page, S.back === null))) refresh(); set({}); void save() }
async function people(r: Room, list: any[]) {
  if (!Array.isArray(list)) return; const ids = new Set(list.map((p) => p.id))
  for (const p of r.people) if (!ids.has(p.id)) { p.left = true; p.on = false; p.here = null }
  for (const x of list) if (goodId(x.id)) {
    let p = personOf(r, x.id); if (!p) r.people.push((p = { id: x.id, name: '', charm: 'cat', tz: null, copy: null, joined: 0, on: false, here: null }))
    p!.joined = Number(x.joined) || 0; p!.on = x.on === true; delete p!.left; if (typeof x.here === 'string') await place(r, x.id, x.here, x.at)
  }
}
async function place(r: Room, by: string, d: unknown, at: unknown) {
  if (typeof d !== 'string') return; const [all, own] = d.split(' '), k = await keys(r), when = Number(at) || Date.now()
  try {
    if (by === r.me) { if (own) follow(r, readHere(await openUp(k.own, own, `${r.id}|${by}|here`), when)); return }
    const p = personOf(r, by), h = all && readHere(await openUp(k.all, all, `${r.id}|${by}|here`), when); if (p && h) { p.here = h; p.tz = h.tz }
  } catch (e) { console.warn('here', e) }
}
/** The same reader went on somewhere else. */
function follow(r: Room, h: Here | null) {
  const b = bookOf(r.book); if (!h) return; if (!b) { r.last = h; return } if (h.at <= r.readAt) return
  const pos = Math.min(b.chars - 1, Math.max(b.start, Math.round(h.p * b.chars))), inside = S.tab === 'reader' && S.book === b.id
  // While this device is being read, it keeps its page. Only a book that was just opened moves along.
  if (inside && (S.back !== null || Date.now() - b.openedAt > 15000)) return
  r.readAt = h.at; if (pos === b.pos) return
  update(b.id, { pos, far: Math.max(b.far, Math.round(h.f * b.chars)), status: b.status === 'want' ? 'reading' : b.status }); if (inside) { void reader()?.goTo(pos); say('Moved to where you left off on your other device.') }
  void save()
}
async function events(r: Room, evs: any[], live: boolean) {
  if (!Array.isArray(evs)) return; const k = await keys(r)
  for (const e of evs) {
    r.seq = Math.max(r.seq, Number(e.seq) || 0); if (!goodId(e.id) || !goodId(e.by)) continue
    const mine = e.by === r.me, to = typeof e.data === 'string' ? e.data[0] : '', about = `${r.id}|${e.by}|${e.id}`
    let x: any = null; if (to === 'a' || (to === 'b' && mine)) try { x = await openUp(to === 'a' ? k.all : k.own, e.data, about) } catch (err) { console.warn('A note couldn’t be opened', err); continue }
    if (mine) again(r, e.id, x, to); else theirs(r, e.id, e.by, x, live, e.id === `me-${e.by}` && x ? await known(r, e.by, x.proof) : [])
  }
}
function theirs(r: Room, id: string, by: string, x: any, live: boolean, keys: string[] = []) {
  let p = personOf(r, by); if (!p) r.people.push((p = { id: by, name: '', charm: 'cat', tz: null, copy: null, joined: Date.now(), on: false, here: null, left: true }))
  if (id === `me-${by}`) {
    if (!x) return; const first = !p.name, was = p.done; p.name = cleanName(x.name) || 'Your reader'; p.charm = charmIds.includes(x.charm) ? x.charm : 'cat'; p.look = readDress(x.look); p.copy = readCopy(x.copy); if (Number.isFinite(x.tz)) p.tz = x.tz; if (Number.isFinite(x.done)) p.done = x.done; else delete p.done
    const stay = p.moved; p.moved = goodId(x.moved) || undefined; p.bring = x.bring === false ? false : undefined; p.as = goodId(x.as) ? x.as : undefined; paintClub(r); tidy(r)
    // Nobody reads the club's first book here, so its name comes from whoever looks after the club
    if (r.who === 'few' && by === r.maker && p.copy && !r.book) r.copy = p.copy
    if (r.from) agreed(r)
    p.keys = [...new Set([...(p.keys ?? []), ...keys])]; p.days = readDays(x.days); if (r.who === 'few' && by === r.maker) r.club = cleanName(x.club, 30) || undefined
    if (r.moved) return; if (live && p.moved && !stay && r.who === 'one' && !pending(r)) return quiet(`${p.name} reads ${r.copy.title} somewhere else now.`); if (live && first) quiet(`${p.name} is reading ${r.copy.title} with you.`); else if (live && p.done && !was) quiet(`${p.name} finished ${r.copy.title}.`); return
  }
  if (r.moved && /^(feel|plan)-/.test(id)) return
  if (id.startsWith('feel-')) { r.feels = r.feels.filter((f) => f.id !== id); const f = readFeel(id, by, x); if (f) { r.feels.push(f); if (live && S.moments.some((m) => m.id === f.to)) quiet(`${p.name}: “${f.as}”`) } return }
  if (id === `plan-${by}`) { r.plans = r.plans.filter((q) => q.by !== by); const q = readPlan(by, x); if (q) { r.plans.push(q); if (live) quiet(`${p.name} would like to meet at ${q.label}${by_(q.day)}.`) } return }
  if (id.startsWith('next-')) {
    const a = readAsk(id, by, x), was = r.asks?.some((q) => q.id === id.slice(5)); r.asks = (r.asks ?? []).filter((q) => q.id !== id.slice(5))
    if (a && r.who === 'one' && !inRoom(a.id) && !r.no?.includes(a.id)) { r.asks.push(a); if (live && !was) quiet(a.club === undefined ? `${p.name} would like to read ${a.copy.title} with you.` : a.join ? `${p.name} invites you to ${a.club || 'a book club'}.` : `${p.name} would like to make ${a.copy.title} a book club.`) } return
  }
  const at = bookAt(id); if (at) {
    if (r.who !== 'few' || r.hall) return; const a = readAsk(`next-${at}`, by, x), was = r.asks?.some((q) => q.id === at); r.asks = (r.asks ?? []).filter((q) => q.id !== at || q.by !== by); if (a) r.asks.push(a)
    if (a && live && !was && wants(r).some((q) => q.id === at)) quiet(`${p.name} added ${a.copy.title} to ${clubName(r)}.`); return twin(r)
  }
  // The book has gone to a club, and so have the notes. Until they've moved too, a note they take back here is taken back there as well.
  if (r.moved) { const c = inRoom(r.moved); if (!x && !p.moved && c) c.notes = c.notes.filter((n) => n.id !== id); return }
  const had = r.notes.find((n) => n.id === id), n = x && readNote(id, by, x)
  if (!n) { if (had) { if (had.open && p.moved) (r.opened ??= {})[id] = had.open; r.notes = r.notes.filter((z) => z !== had); r.want = r.want.filter((z) => z !== id); if (had.kind === 'voice') dropAudio(id); if (S.m === id && S.panel === 'moment') set({ panel: 'quiet', pick: null, m: '' }) } return }
  // The words of a recording come a little later than the recording, so a note can arrive twice
  if (had) Object.assign(had, { ...n, section: had.section, start: had.start, end: had.end, book: had.book }); else { if (!r.fresh) { const o = S.rooms.find((z) => z.opened?.[id])?.opened![id]; if (o) n.open = o } r.notes.push(n) }
  if (n.kind === 'voice' && !had?.sound && !r.want.includes(id)) r.want.push(id)
  if (!had) { fit(r); if (live) { void sounds(r.id); announce(r, r.notes.find((z) => z.id === id)!) } }
}
/** Said on the street, never over a page. The Friends page shows it all already. */
const quiet = (t: string, ms = 5000) => { if (S.tab !== 'reader' && S.tab !== 'together') say(t, ms) }
/** There, a note simply appears on its line. */
function announce(r: Room, n: Theirs) {
  const b = bookOf(r.book), who = nameOf(r, n.by); if (!live(r)) return
  const why = sealed(n, atOf(r, n), state(r)), mine = n.re && S.moments.some((m) => m.id === n.re), on = b ? ` in ${b.title}` : ''
  quiet(mine ? `${who} answered you${on}.` : n.ask !== undefined ? `${who} answered the question.` : n.last ? `${who} left some last words${on}.` : why ? `${who} left a note further on${on}.` : `${who} left a note on a page you’ve read${on}.`, 4500)
}
/** Something of mine, from another of my devices or from before. */
function again(r: Room, id: string, x: any, to: string) {
  if (id === `me-${r.me}`) { for (const q of Array.isArray(x?.proof) ? x.proof.slice(0, 8) : []) if (pair(q) && !r.proof?.some(([k]) => k === q[0])) r.proof = [...(r.proof ?? []), q]; const d = readDays(x?.days); if (d) r.days = [...new Set([...d, ...(r.days ?? [])])].sort(byDay).slice(-14) }
  if (r.dirty.includes(id)) return
  if (id === `me-${r.me}`) { if (['one', 'few', 'self'].includes(x?.who)) r.who = x.who; if (r.who === 'few' && r.maker === r.me) r.club = cleanName(x?.club, 30) || r.club; S.set.name ||= cleanName(x?.name); if (r.mine && charmIds.includes(x?.charm)) { S.set.charm = x.charm; const l = readDress(x.look); if (l) S.set.looks = { ...S.set.looks, [x.charm]: l } } return }
  if (id === `state-${r.me}`) { if (x?.club && !r.moved) void goAlong(r, x.club); const b = bookOf(r.book); if (x && b) update(b.id, { ...(x.done && b.status !== 'finished' && { status: 'finished', finishedAt: x.done, far: b.chars, pos: b.start }), ...(Array.isArray(x.marks) && { marks: x.marks.filter((m: any) => Number.isFinite(m?.at) && typeof m.text === 'string') }) }); return }
  // On the way to a club: what leaves this room isn't deleted, it's there already
  if (r.moved || along.has(r.id)) return
  if (id.startsWith('feel-')) { r.feels = r.feels.filter((f) => f.id !== id); const f = readFeel(id, r.me, x); if (f) r.feels.push(f); return }
  if (id === `plan-${r.me}`) { r.plans = r.plans.filter((q) => q.by !== r.me); const q = readPlan(r.me, x); if (q) r.plans.push(q); return }
  const b = bookOf(r.book), had = S.moments.find((m) => m.id === id); if (!b) return
  if (!x) { if (had && r.mine && !to) removeQuietly(id); return }
  const n = readNote(id, r.me, x); if (!n) return
  const { by: _by, from, ...m } = n, at = sameCopy(b, from.c) ? null : splitPlace(b.sections, from.o * b.chars)
  const now: Moment = { ...m, ...(at && { ...at, end: at.start + m.end - m.start }), book: b.id, relived: had?.relived ?? 0, ...(to === 'a' && { room: r.id }) }
  if (had) S.moments = S.moments.map((o) => (o.id === id ? now : o)); else { S.moments = [...S.moments, now]; if (now.kind === 'voice') r.want.push(id) }
}
/** Works out where each note goes in this reader's copy. The same file needs no work. Another edition is searched for the words. */
function fit(r: Room) {
  const b = bookOf(r.book); if (!b) return; const look: Theirs[] = []
  for (const n of r.notes) {
    const k = fitKey(b, n.from.c); if (n.fit === k) continue; n.fit = k; n.book = b.id; delete n.rough
    if (sameCopy(b, n.from.c)) { n.section = n.from.section; n.start = n.from.start; n.end = n.from.end; continue }
    const at = splitPlace(b.sections, n.from.o * b.chars); n.section = at.section; n.start = at.start; n.end = at.start + 1; if (n.ask !== undefined || n.last) continue; n.rough = true; if (n.quote && !n.spot) look.push(n)
  }
  if (look.length) void fileOf(b).then((f) => placeIn(b, async () => f, look.map((n) => ({ quote: n.quote, before: n.before, after: n.after, near: n.from.o * b.chars })))).then((found) => {
    found.forEach((s, i) => { const n = look[i]!; if (!s || n.fit !== fitKey(b, n.from.c)) return; const at = splitPlace(b.sections, s[0]); n.section = at.section; n.start = at.start; n.end = at.start + s[1] - s[0]; delete n.rough })
    if (S.tab === 'reader' && S.book === b.id) refresh(); set({}); void save()
  }).catch((e) => console.warn('fit', e))
}
function refused(r: Room, why: string) {
  if (entering.has(r.id) && !r.born) return void entering.set(r.id, why === 'full' ? 'full' : 'gone')
  if (why === 'gone') { if (r.leaving) return ended(r); r.make = true; delete r.posted; resend(r); return void save() }
  if (['full', 'wrong', 'out'].includes(why)) { if (r.leaving) return ended(r); r.left = Date.now(); if (r.who === 'few' && !r.hall) for (const x of S.rooms) if (x.hall === r.id && live(x)) leaveRoom(x, 'take'); r.notes = r.notes.filter((n) => n.open); tune(); if (!r.hall || hallOf(r)) say(`You’re no longer sharing ${r.copy.title}. Your notes are still here.`, 6000); set({}); void save() }
}

// ---- what leaves
const wake = new Map<string, number>()
/** Something changed. It's sent when there's a connection, however long that takes. */
export function mark(r: Room, ...ids: string[]) {
  for (const id of ids) { if (!r.dirty.includes(id)) r.dirty.push(id); if (flying.has(r.id + id)) flying.set(r.id + id, false) }
  clearTimeout(wake.get(r.id)); wake.set(r.id, window.setTimeout(() => void flush(r.id), 60)); void save()
}
const resend = (r: Room) => { r.seq = 0; r.up = []; r.dirty = [...new Set([`me-${r.me}`, ...(r.mine ? [`state-${r.me}`] : []), ...r.plans.filter((p) => p.by === r.me).map(() => `plan-${r.me}`), ...r.feels.filter((f) => f.by === r.me).map((f) => f.id), ...S.rooms.filter((x) => (x.pal === r.id && x.asking) || x.calls?.includes(r.id)).map((x) => `next-${x.id}`), ...S.rooms.filter((x) => x.hall === r.id && x.posted).map((x) => bookId(x.id, r.me)), ...S.moments.filter((m) => m.room === r.id || (r.mine && m.book === r.book)).map((m) => m.id), ...r.dirty])] }
const zone = () => -new Date().getTimezoneOffset()
const copyOf = (b: Book): Copy => ({ title: b.title, author: b.author, chars: b.chars, words: b.words, ...(b.print && { print: b.print }), ...(!b.print && { classic: CLASSICS.find((c) => c.title === b.title && c.author === b.author)?.file }) })
function content(r: Room, id: string): ['a' | 'b', object] | null {
  const b = bookOf(r.book)
  if (id === `me-${r.me}`) return ['a', { v: 1, name: S.set.name, charm: S.set.charm, look: S.set.looks[S.set.charm], tz: zone(), copy: b ? copyOf(b) : r.copy, who: r.who, gift: r.gift, ...(b?.finishedAt && { done: b.finishedAt }), ...(r.who === 'one' && { proof: r.proof, ...(r.place && { days: r.days }) }), ...(r.who !== 'self' && { moved: r.moved }), ...(r.who === 'few' && { ...(r.maker === r.me && { club: hallOf(r)?.club ?? r.club }), ...(r.hall && { as: inRoom(r.hall)?.me }), ...(r.bring === false && { bring: false }) }) }]
  if (id.startsWith('next-')) { const x = inRoom(id.slice(5)), h = x && hallOf(x); /* only to the friend who's asked */ if (x?.asking && x.pal === r.id) return ['a', { secret: x.secret, copy: x.copy, ...(x.from && { club: x.club ?? '', ...(x.bring === false && { bring: false }) }) }]
    return x && h && live(x) && !x.from && x.calls?.includes(r.id) ? ['a', { secret: x.secret, copy: x.copy, club: clubName(h), join: true, ...(h !== x && { hall: h.secret }) }] : null }
  const put = bookAt(id); if (put) { const x = inRoom(put); return x && live(x) && !x.moved && !x.draft && x.hall === r.id ? ['a', { secret: x.secret, copy: x.copy }] : null }
  if (id === `state-${r.me}` && r.moved && r.mine) { const c = r.moved === r.id ? undefined : inRoom(r.moved); return c ? ['b', { club: { secret: c.secret, me: c.me, token: c.token, own: c.own, fresh: c.fresh, who: c.who, hall: c.hall, pal: c.pal, bring: c.bring } }] : null }
  if (id === `state-${r.me}`) return b && r.mine ? ['b', { done: b.status === 'finished' ? b.finishedAt : 0, marks: b.marks ?? [] }] : null
  if (id === `plan-${r.me}`) { const p = r.plans.find((q) => q.by === r.me); return p ? ['a', p] : null }
  if (id.startsWith('feel-')) { const f = r.feels.find((q) => q.id === id); return f ? ['a', { to: f.to, as: f.as }] : null }
  const m = S.moments.find((x) => x.id === id), to = m && (m.room === r.id ? 'a' : r.mine && m.book === r.book ? 'b' : ''); if (!m || !b || !to) return null
  const { section, start, end, quote, before, after, kind, text, state, at, seconds, levels, spot, re, ask, last } = m
  return [to, { m: { section, start, end, quote: quote.slice(0, 3000), before, after, kind, text: text.slice(0, 9000), state, at, seconds, levels, spot }, o: offsetOf(m) / b.chars, c: [b.chars, b.words, ...(b.print ? [b.print] : [])], re, ask, last }]
}
const pass = (r: Room) => ({ Authorization: `Bearer ${r.me}.${r.token}` })
const soundId = (r: Room, by: string, to: string, id: string) => `${r.id}|${by}|${to}|sound|${id}`
/** The recording goes first, so it's there when the note arrives. */
async function sendSound(r: Room, id: string, to: 'a' | 'b') {
  if (r.up.includes(to + id)) return true
  let f: Blob; try { f = await recording(id) } catch { return true }
  const type = new TextEncoder().encode((f.type || 'audio/mp4').slice(0, 60)), raw = new Uint8Array(await f.arrayBuffer()), all = new Uint8Array(1 + type.length + raw.length); all[0] = type.length; all.set(type, 1); all.set(raw, 1 + type.length)
  const k = await keys(r), q = await ask(`${r.id}/v/${id}`, { method: 'PUT', headers: { ...pass(r), 'Content-Type': 'application/octet-stream' }, body: await lock(to === 'a' ? k.all : k.own, all, soundId(r, r.me, to, id)) }, 60000)
  if (q.status === 413) say('That recording is too long to share, so only its words are.', 5000); else if (q.status === 507) say('There’s no more room for shared recordings in this book, so only the words are shared.', 6000); else if (!q.ok) return false
  r.up.push(to + id); return true
}
const busy = new Set<string>()
async function flush(id: string) {
  if (busy.has(id)) return; busy.add(id)
  try {
    for (let r = inRoom(id); r && lines.get(id)?.up && !r.leaving; r = inRoom(id)) {
      const next = r.dirty.find((x) => !flying.has(id + x)); if (!next || [...flying.keys()].filter((x) => x.startsWith(id)).length >= 6) break
      flying.set(id + next, true); const c = content(r, next), m = c && S.moments.find((x) => x.id === next)
      try { if (m?.kind === 'voice' && !(await sendSound(r, next, c![0]))) { flying.delete(id + next); break } } catch (e) { console.warn('sound', e); flying.delete(id + next); break }
      const k = await keys(r); if (!lines.get(id)?.send(c ? { t: 'put', id: next, d: await lockUp(c[0] === 'a' ? k.all : k.own, c[0], c[1], `${r.id}|${r.me}|${next}`) } : { t: 'drop', id: next })) { flying.delete(id + next); break }
    }
  } finally { busy.delete(id) }
}
const told = new Map<string, { t: number; what: string }>(), soon = new Map<string, number>()
/** Tells the others where I am. A page turned quickly is only told once it's stayed on. */
export function tellPlace(r: Room, now = false) {
  if (!lines.get(r.id)?.up) return; clearTimeout(soon.get(r.id))
  const last = told.get(r.id), wait = now || !last ? 0 : Math.max(0, 1200 - (Date.now() - last.t)); if (wait) return void soon.set(r.id, window.setTimeout(() => tellPlace(r, true), wait))
  // A device that hasn't been read on yet has nothing to say about where I am
  const b = bookOf(r.book); if (!b || (r.mine && !r.readAt)) return
  const x = { p: b.status === 'finished' ? 1 : b.pos / b.chars, f: b.status === 'finished' ? 1 : b.far / b.chars, r: S.tab === 'reader' && S.book === b.id && !document.hidden, tz: zone() }, what = JSON.stringify([x, r.place, r.mine]); if (last?.what === what && Date.now() - last.t < 150000) return
  told.set(r.id, { t: Date.now(), what })
  void keys(r).then(async (k) => { const about = `${r.id}|${r.me}|here`, all = await lockUp(k.all, 'a', r.place ? x : { r: false, tz: x.tz, hid: true }, about); lines.get(r.id)?.send({ t: 'here', d: r.mine ? `${all} ${await lockUp(k.own, 'b', { ...x, p: b.pos / b.chars }, about)}` : all }) })
}
const fetching = new Set<string>()
/** Brings the recordings over, so they play without a connection. */
async function sounds(id: string) {
  if (fetching.has(id) || !inRoom(id)?.want.length) return; fetching.add(id)
  try {
    await save(true) // so a recording never arrives before its note is kept
    for (let r = inRoom(id); r?.want.length && lines.get(id)?.up; r = inRoom(id)) {
      const w = r.want[0]!, n = r.notes.find((x) => x.id === w), m = S.moments.find((x) => x.id === w), end = (s?: 'here' | 'gone') => { r!.want = r!.want.filter((x) => x !== w); if (n && s) n.sound = s; set({}); void save() }
      if (!n && !m) { end(); continue }
      const q = await ask(`${id}/v/${w}`, { headers: pass(r) }, 60000); if (q.status === 404) { end('gone'); continue } if (!q.ok) break
      const raw = new Uint8Array(await q.arrayBuffer()), k = await keys(r), to = n || m!.room === r.id ? 'a' : 'b'
      try { const all = await unlock(to === 'a' ? k.all : k.own, raw, soundId(r, n?.by ?? r.me, to, w)), t = new TextDecoder().decode(all.subarray(1, 1 + all[0]!)); await store.putFile(audioName(w), new Blob([all.slice(1 + all[0]!)], { type: /^audio\/(mp4|webm|ogg|aac|mpeg|wav|x-m4a)(;[\w\s=.,"-]*)?$/.test(t) ? t : 'audio/mp4' })); end('here') } catch (e) { console.warn('A recording couldn’t be opened', e); end('gone') }
    }
  } catch (e) { console.warn('sounds', e) } finally { fetching.delete(id) }
}

// ---- the app tells these when something of the reader's own changes
/** Called for every new note, before it's kept. */
export const tag = <T extends Moment>(m: T): T => { const r = CAN && sharedOf(m.book); return r && (r.share || m.re || m.ask !== undefined) ? { ...m, room: r.id } : m }
export const changed = (m: Moment) => { const r = CAN && (inRoom(m.room ?? '') ?? roomOf(m.book)); if (r && live(r) && (m.room === r.id || r.mine)) mark(r, m.id) }
/** Shares a note that was private, or takes one back. */
export function setShared(m: Moment, on: boolean) {
  const r = sharedOf(m.book); if (!r) return
  S.moments = S.moments.map((x) => (x.id === m.id ? { ...x, room: on ? r.id : undefined } : x)); mark(r, m.id); set({ more: false }); say(on ? `Shared with ${shareWith(r)}.` : `Only you have this now. It’s being removed from ${here(r).length === 1 ? `${shareWith(r)}’s copy` : 'the other copies'}.`)
}
export const setShare = (r: Room, on: boolean) => { r.share = on; set({}); void save() }
export const setRoom = (r: Room, x: Partial<Pick<Room, 'show' | 'place' | 'paused' | 'asked'>>) => { Object.assign(r, x); if ('place' in x) { tellPlace(r, true); mark(r, `me-${r.me}`) } if ('paused' in x) { if (r.paused) for (const p of r.people) p.on = false; tune() } refresh(); set({}); void save() }
export function feel(n: Theirs, as: string) {
  const r = roomBy(n); if (!r || !live(r)) return; const id = `feel-${n.id}-${r.me}`, had = r.feels.find((f) => f.id === id)
  r.feels = r.feels.filter((f) => f.id !== id); if (had?.as !== as) r.feels.push({ id, to: n.id, as, by: r.me }); mark(r, id); set({ more: false })
}
export const feelsOn = (m: Moment) => (roomBy(m)?.feels ?? []).filter((f) => f.to === m.id)
export function setPlan(r: Room, p: { p: number; label: string; day: string } | null) { r.plans = r.plans.filter((q) => (p ? q.by !== r.me : false)); if (p) r.plans.push({ ...p, set: Date.now(), by: r.me }); mark(r, `plan-${r.me}`); set({ sheet: '' }) }
/** The reader's name, charm or progress changed. */
export const profile = () => { for (const r of rooms()) mark(r, `me-${r.me}`) }
export function finished(book: string) { const r = roomOf(book); if (r) { mark(r, `me-${r.me}`, `state-${r.me}`); tellPlace(r, true) } }
export const marksChanged = (book: string) => { const r = roomOf(book); if (r?.mine) mark(r, `state-${r.me}`) }
/** Books finished by everyone in the room. */
export const pairs = () => S.rooms.filter((r) => r.who !== 'self' && !!bookOf(r.book)?.finishedAt && others(r).some((p) => p.done)).length
/** The book goes, and everything in it. */
export function bookGone(book: string) { for (const r of S.rooms.filter((x) => x.book === book)) { for (const n of r.notes) if (n.kind === 'voice') dropAudio(n.id); if (live(r) && r.who === 'few' && !r.hall && !r.from && (there(r).length || S.rooms.some((x) => x.hall === r.id && live(x)))) release(r); else if (live(r)) leaveRoom(r, 'take'); else if (!r.leaving) S.rooms = S.rooms.filter((x) => x !== r) } }

// ---- inviting and joining
/** Whoever gets an invite may not have an app, so it always leads to the website. */
export const HOME = () => (isPhone || isDesk ? SITE : location.origin + location.pathname)
const until = async (f: () => boolean, ms: number) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((o) => setTimeout(o, 80)); return f() }
const pair = (q: any): q is [string, string] => Array.isArray(q) && typeof q[0] === 'string' && typeof q[1] === 'string' && q[0].length < 100 && q[1].length < 200
const byDay = (a: string, b: string) => { const n = (d: string) => d.split('-').reduce((k, x) => k * 100 + Number(x), 0); return n(a) - n(b) }
/** What shows a friend that it's the same person in another book. Kept on this device only, and never part of a backup. */
let self: Promise<Self> | null = null
const mySelf = () => (self ??= (async () => { try { const x = JSON.parse(localStorage.getItem('storeys-self') ?? ''); if (x.pub && x.key) return x as Self } catch { /* the first time */ } const x = await newSelf(); localStorage.setItem('storeys-self', JSON.stringify(x)); return x })())
const proofFor = async (id: string, me: string): Promise<[string, string]> => { const x = await mySelf(); return [x.pub, await vouch(x, `${id}|${me}`)] }
/** Signs a room from before version 2.1, or one that came from another device. Everything in it is read once more, because the older version didn't know about asking. */
async function sign(r: Room) {
  if (r.who !== 'one' || !live(r)) return; const { pub } = await mySelf(), old = !r.proof; if (r.proof?.some(([k]) => k === pub)) return
  r.proof = [...(r.proof ?? []), await proofFor(r.id, r.me)].slice(-8); r.days ??= daysOf(r.book); mark(r, `me-${r.me}`); if (old) { r.seq = 0; lines.get(r.id)?.send({ t: 'more', since: 0 }) }
}
const known = async (r: Room, by: string, list: unknown) => { const out: string[] = []; for (const q of Array.isArray(list) ? list.slice(0, 8) : []) if (pair(q) && (await vouched(q[0], q[1], `${r.id}|${by}`))) out.push(q[0]); return out }
const daysOf = (book: string) => [...new Set(S.sessions.filter((s) => s.book === book && Date.now() - s.start < 14 * 864e5).map((s) => dayKey(s.start)))]
async function make(b: Book, who: Room['who'], x: Partial<Room>, secret = random(16)): Promise<Room> {
  const me = x.me ?? random(9), id = await addressOf(secret); return { id, secret, me, token: random(18), own: random(16), book: b.id, copy: copyOf(b), who, maker: me, seats: who === 'few' ? 8 : 2, made: Date.now(), born: 0, seq: 0, make: true, people: [], notes: [], feels: [], plans: [], dirty: [], up: [], want: [], share: true, show: true, place: true, readAt: b.openedAt, asked: 0, ...(who === 'one' && { proof: [await proofFor(id, me)], days: daysOf(b.id) }), ...x }
}
const blank: Inviting = { book: '', who: 'one', club: '', gift: false, old: false, fresh: false, bring: false, busy: false, room: '', link: '', why: '' }
/** For a book that's shared already, this shows its link. A club has one link for all its books. */
export const invite = (book: string, who: Room['who'] = 'one') => { const s = sharedOf(book), r = s && (hallOf(s) ?? s); set({ sheet: '', way: '', inviting: { ...blank, book, who: r?.who ?? who, room: r?.id ?? '', link: r && seatsLeft(r) > 0 ? linkOf(r) : '' } }) }
export const inviteMore = (hall: Room) => set({ sheet: '', way: '', inviting: { ...blank, book: hall.book, who: 'few', room: hall.id, link: linkOf(hall) } })
/** Makes sure the relay has a new room. If it can't be reached, nothing has happened. */
const settled = async (r: Room) => { tune(); if (await until(() => connected(r) && !r.dirty.includes(`me-${r.me}`), 9000)) return true; S.moments = S.moments.map((m) => (m.room === r.id ? { ...m, room: undefined } : m)); S.rooms = S.rooms.filter((x) => x !== r); tune(); return false }
const offline = (what: string) => (navigator.onLine ? 'The relay can’t be reached just now. Try again in a minute.' : `You’re offline. ${what} needs a connection, only this once.`)
/** Notes from before stay private unless they're chosen as part of a gift. */
const shareOld = (r: Room, v: Inviting) => { if (v.gift && v.old) { S.moments = S.moments.map((m) => (m.book === r.book && m.kind !== 'mark' && m.ask === undefined ? { ...m, room: r.id } : m)); mark(r, ...S.moments.filter((m) => m.room === r.id).map((m) => m.id)) } }
/** Makes the room on the relay, then the link to it. */
export async function makeInvite() {
  const v = S.inviting, b = v && bookOf(v.book); if (!v || !b || v.busy) return
  const had = roomOf(v.book)
  if (had && v.who === 'self') return addDevice(had)
  if (had?.who === 'self' && v.who === 'one') { had.who = 'one'; had.gift = v.gift || undefined; shareOld(had, v); await sign(had); mark(had, `me-${had.me}`); return set({ rsel: had.id, inviting: { ...v, room: had.id, link: linkOf(had) } }) }
  if (had && pending(had)) return set({ inviting: { ...v, why: `${b.title} waits for ${here(had)[0]?.name || 'your friend'}’s yes. Take that back first.` } })
  if (had?.who === 'one' && v.who === 'few' && here(had).length) return toClub(had, v)
  set({ inviting: { ...v, busy: true, why: '' } }); void save()
  const r = await make(b, v.who, { gift: v.gift || undefined, ...(v.who === 'few' && { club: cleanName(v.club, 30) || undefined }), ...(v.who === 'self' && { mine: true }), ...(had && { draft: true }) }); S.rooms = [...S.rooms, r]
  shareOld(r, v); resend(r); if (!(await settled(r))) return set({ inviting: { ...v, busy: false, why: offline('An invite') } })
  if (had) move(had, r, v.bring); if (v.fresh) { startAfresh(b.id); tellPlace(r, true) }
  await save(true); set({ rsel: r.id, inviting: { ...v, busy: false, room: r.id, link: linkOf(r) } })
}
export const linkOf = (r: Room) => (r.who === 'self' ? deviceLink(HOME(), r.secret, r) : inviteLink(HOME(), r.secret))
/** The same reader on another device: from now on, private notes and bookmarks go along too, locked with a key only the reader has. */
export function addDevice(r: Room) { r.mine = true; resend(r); void flush(r.id); void save(); told.delete(r.id); tellPlace(r, true); set({ inviting: { ...blank, book: r.book, who: 'self', room: r.id, link: deviceLink(HOME(), r.secret, r) } }) }
export const seatsLeft = (r: Room) => r.seats - r.people.filter((p) => !p.left).length
/** For a club this is its hall, and the other books follow. */
export const freeSeat = (r: Room, p: Person) => { if (lines.get(r.id)?.send({ t: 'free', id: p.id })) say(`${p.name || 'That reader'} can’t read along any more. The invite works again.`, 5000); else say('This needs a connection.') }
export const deviceText = (v: Invite) => deviceLink(HOME(), v.secret, v.mine!)
export const message = (r: Room) => { const t = r.copy.title, me = S.set.name; return r.who === 'self' ? `Storeys: ${t} on my other device` : r.gift ? `I left you some notes in ${t}. They open as you read.` : `Read ${t} with me${me ? `, ${me}` : ''}. We can leave each other notes on the lines.` }
export async function sendLink(link: string, r: Room) {
  if (isPhone) try { return void (await Share.share({ text: message(r), url: link })) } catch (e) { if (/abort|cancel/i.test(String(e))) return }
  else if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ text: message(r), url: link }) } catch (e) { if (/abort|cancel/i.test(String(e))) return }
  await copyText(link, 'The link is copied. Paste it in a message.')
}
export async function copyText(t: string, then: string) { try { await navigator.clipboard.writeText(t); say(then, 4500) } catch (e) { console.warn(e); say('That couldn’t be copied. Hold the link to copy it yourself.', 5000) } }

export async function openInvite(text: string) {
  const v = readInvite(text); if (!v) return say('There’s no invite in that. Copy the whole link and try again.', 5000)
  if (!CAN) return say('This copy of Storeys can’t read together.')
  const id = await addressOf(v.secret), had = inRoom(id)
  if (had && live(had)) { S.rsel = id; if (S.tab === 'reader') leave(); go('together'); return say(had.maker === had.me && !here(had).length ? 'This is your own invite. Send it to the person you’d like to read with.' : 'You’re already in this one.', 5000) }
  if (S.tab === 'reader') leave()
  set({ sheet: '', inviting: null, joining: { invite: v, state: 'look', host: null } })
  const to = (x: Partial<Joining>) => { if (S.joining?.invite === v) set({ joining: { ...S.joining, ...x } }) }
  try {
    const q = await ask(id, {}, 12000); if (q.status === 404) return to({ state: 'gone' }); if (!q.ok) return to({ state: 'off' })
    const x = await q.json(), card = x.card && (await openUp(await keyOf(v.secret, 'notes'), x.card, `${id}|${x.maker}|me-${x.maker}`)), copy = readCopy(card?.copy); if (!card || !copy) return to({ state: 'gone' })
    const host: Host = { name: cleanName(card.name) || 'Someone', charm: charmIds.includes(card.charm) ? card.charm : 'cat', look: readDress(card.look), copy, who: ['one', 'few', 'self'].includes(card.who) ? card.who : 'one', club: card.who === 'few' ? cleanName(card.club, 30) : '', gift: card.gift === true, tz: Number.isFinite(card.tz) ? card.tz : null }
    to({ host, state: !v.mine && x.taken >= x.seats ? 'full' : APPLE && !HOMESCREEN ? 'browser' : 'ready' })
  } catch (e) { console.warn(e); to({ state: 'off' }) }
}
/** The same book on this device: the very same text, or at least one with the same name. */
export const sameHere = (c: Copy) => shelf().find((b) => sameBook(b, c)), alike = (c: Copy) => { const t = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return shelf().find((b) => t(b.title) === t(c.title)) }
/** Rooms that are being joined, and what came of it. */
const entering = new Map<string, 'wait' | 'full' | 'gone'>()
async function enter(secret: string, copy: Copy, who: Room['who'], x: Partial<Room>): Promise<Room | 'full' | 'gone' | 'off'> {
  const r = await make({ ...copy, id: '', openedAt: 0 } as unknown as Book, who, { ...x, make: undefined, maker: '', copy }, secret); if (!x.mine) r.dirty = [`me-${r.me}`]
  entering.set(r.id, 'wait'); S.rooms = [...S.rooms, r]; tune(); await until(() => r.born > 0 || entering.get(r.id) !== 'wait', 12000)
  const how = entering.get(r.id)!; entering.delete(r.id); if (r.born > 0) return r
  S.rooms = S.rooms.filter((y) => y !== r); tune(); return how === 'wait' ? 'off' : how
}
/** A book is shared with one friend or one club at a time. */
const taken = (c: Copy) => { const at = sameHere(c), r = at && roomOf(at.id); if (r) say(r.who === 'self' ? `${at.title} is kept in step with your other device. Stop that first, under Friends.` : `You’re already reading ${at.title} with ${withWhom(r)}. A book can be shared with one friend or club at a time.`, 6500); return !!r }
export async function join() {
  const j = S.joining, h = j?.host; if (!j || !h || j.state === 'busy' || (j.invite.mine && taken(h.copy))) return
  set({ joining: { ...j, state: 'busy' } }); void save()
  const v = j.invite, r = await enter(v.secret, h.copy, h.who, { gift: h.gift || undefined, club: h.club || undefined, ...(v.mine && { me: v.mine.me, token: v.mine.token, own: v.mine.own, mine: true }) })
  if (typeof r === 'string') return set({ joining: { ...j, state: r } })
  const at = v.mine ? undefined : mineOf(h.copy), had = at && roomOf(at.id); if (had && had !== r) move(had, r, S.bring)
  S.rsel = r.id; set({ joining: null }); go('together'); await save(true); if (!r.book) await bringBook(r); if (j.fresh && bookOf(r.book)) { startAfresh(r.book); tellPlace(r, true); set({}) }
}
/** Puts a book up for a friend or a club to read too. It travels inside a room you already share, so nobody has to send a link.
 *  A book that's shared somewhere else moves here, and only once its new room is there. */
export async function askFor(base: Room, b: Book, x: { bring?: boolean; fresh?: boolean } = {}): Promise<boolean> {
  const had = roomOf(b.id), club = base.who === 'few'; let r = had; if (had && pending(had)) { say(`${b.title} waits for ${here(had)[0]?.name || 'your friend'}’s yes. Take that back first.`, 5000); return false }
  if (r?.who === 'self' && !club) { r.who = 'one'; r.pal = base.id; await sign(r); mark(r, `me-${r.me}`) }
  else {
    r = await make(b, club ? 'few' : 'one', { ...(club ? { hall: base.id, share: base.share, show: base.show, place: base.place } : { pal: base.id }), ...(had && { draft: true }) }); S.rooms = [...S.rooms, r]; resend(r)
    if (had) { if (!(await settled(r))) { say(`${offline('Moving a book')} Nothing has changed.`, 6000); return false } move(had, r, !!x.bring) }
  }
  if (x.fresh) { startAfresh(b.id); tellPlace(r, true) }
  friends(); set({ rsel: r.id, rall: false, sheet: '', next: '' }); tune(); if (club) order(r); else asking(r); await save(true); return true
}
/** The ask goes out once there's a room to join, and is taken back when it's been answered or the book isn't shared any more. */
function asking(r: Room) {
  const base = r.pal && inRoom(r.pal); if (r.hall || !base || !live(base) || (!r.asking && r.maker !== r.me)) return
  const on = live(r) && r.born > 0 && !r.draft && !there(r).length && !others(r).length && (r.who === 'one' || !!r.from); if (on !== !!r.asking) { r.asking = on || undefined; mark(base, `next-${r.id}`) }
}
/** Keeps a club in order: its books are put up in the hall, nobody stays in a book after leaving the club, and everyone has one colour. */
function order(r: Room) {
  if (r.who !== 'few') return; const hall = hallOf(r); if (!hall) return
  for (const x of S.rooms) if (x.hall === hall.id && live(x) && !x.moved && x.born > 0 && !x.draft) {
    if (!x.posted) { x.posted = true; mark(hall, bookId(x.id, hall.me)) }
    if (x.maker === x.me) for (const p of there(x)) if (p.as && personOf(hall, p.as)?.left) lines.get(x.id)?.send({ t: 'free', id: p.id })
    paintClub(x)
  }
  twin(hall)
}
function paintClub(r: Room) { const hall = r.hall && hallOf(r); if (hall) for (const p of r.people) { const i = p.as ? others(hall).findIndex((q) => q.id === p.as) : -1; if (i >= 0) p.tint = i } }
const joined = new Set<string>()
/** Two people put up the same book at the same time. Every device picks the same one of the two, and whoever is in the other moves over with all their notes. */
function twin(hall: Room) {
  for (const x of S.rooms) if (x.hall === hall.id && live(x) && !x.moved && !x.draft && x.born > 0 && !joined.has(x.id)) {
    const a = hall.asks?.find((q) => q.id < x.id && sameBook(q.copy, x.copy) && !hall.no?.includes(q.id)); if (!a) continue
    joined.add(x.id); void addressOf(a.secret).then(async (id) => {
      const c = id === a.id ? await enter(a.secret, a.copy, 'few', { hall: hall.id, share: x.share, show: x.show, place: x.place }) : 'gone'
      if (typeof c === 'string') { joined.delete(x.id); if (c === 'gone') hall.no = [...(hall.no ?? []), a.id]; return } const at = S.rsel === x.id; move(x, c, true); if (at) S.rsel = c.id; set({}); void save()
    })
  }
}
/** Says yes to a book that a friend or somebody in the club has put up, or to a whole club. If my copy is shared somewhere else, it moves. */
export async function joinBook(base: Room, a: Ask, x: { bring?: boolean; fresh?: boolean } = {}): Promise<boolean> {
  if (S.going) return false; set({ going: a.id }); const name = nameOf(base, a.by), club = a.club !== undefined || base.who === 'few', b = mineOf(a.copy), had = b && roomOf(b.id), both = a.club !== undefined && !a.join
  const own = had && pending(had); if (own) callOff(own)
  const no = (why: 'full' | 'gone' | 'off') => { if (why !== 'off') { base.asks = base.asks?.filter((q) => q.id !== a.id); if (base.who === 'few') base.no = [...(base.no ?? []), a.id] } say(why === 'off' ? offline('Joining') : why === 'full' ? 'Every place in it is taken.' : `${name} has taken this back.`, 5000); set({ going: '' }); void save(); return false }
  // Back to the club's first book
  if (a.id === base.id) { delete base.moved; base.seq = 0; if (had) move(had, base, !!x.bring); else await bringBook(base); if (x.fresh && base.book) startAfresh(base.book); mark(base, `me-${base.me}`); lines.get(base.id)?.send({ t: 'more', since: 0 }); return arrived(base) }
  if ((await addressOf(a.secret)) !== a.id) return no('gone')
  let hall = base.who === 'few' ? base : undefined
  if (a.hall) { const id = await addressOf(a.hall), h = inRoom(id) ?? (await enter(a.hall, a.copy, 'few', { moved: id, club: a.club || undefined, pal: base.id })); if (typeof h === 'string') return no(h); hall = h }
  const c = await enter(a.secret, a.copy, club ? 'few' : 'one', { ...(hall ? { hall: hall.id } : { pal: base.id }), ...(club && { club: a.club || undefined, share: base.share, show: base.show, place: base.place, fresh: ((had || both) && x.fresh) || undefined }) }); if (typeof c === 'string') return no(c)
  base.asks = base.asks?.filter((q) => q.id !== a.id || base.who === 'few')
  if (both) { c.bring = !!x.bring; carry(base, c, { id: c.maker, bring: a.bring !== false }) } if (had && !(both && had === base)) move(had, c, !!x.bring)
  if (!c.book) { S.rsel = c.id; await bringBook(c); if (x.fresh && c.book) { startAfresh(c.book); tellPlace(c, true) } }
  return arrived(c)
}
async function arrived(r: Room) { friends(); S.rsel = r.id; S.rall = false; set({ going: '', sheet: '', next: '' }); order(r); if (S.tab !== 'reader') go('together'); await save(true); return true }
/** Invites a friend to a club, with one tap on their side. */
export function call(r: Room, base: Room) { r.calls = [...new Set([...(r.calls ?? []), base.id])]; mark(base, `next-${r.id}`); set({ sheet: '', next: '', rsel: r.id, rall: false }); say(`${mate(base)?.name || 'Your friend'} is invited to ${clubName(r)}.`, 5000); void save(true) }

/** A book I read with one friend goes on to a club with a second one. The first is asked, and the second is invited after a yes. */
export const clubWith = (at: Room, third: Room, bring: boolean) => toClub(at, { ...blank, book: at.book, who: 'few', bring, call: third.id })
// ---- a book moves from one place to another
/** Opens the way there. Nothing happens yet. */
export const makeClub = (book: string) => set({ sheet: '', way: '', inviting: { ...blank, book, who: 'few' } })
/** The club that waits for a yes from the friend in this room. */
export const pending = (r: Room) => S.rooms.find((x) => x.from === r.id && live(x))
/** A club has more seats, so it's a new room with a new key. The friend is asked first, and nothing moves until they've said yes. */
async function toClub(base: Room, v: Inviting) {
  const b = bookOf(v.book)!, name = here(base)[0]!.name, third = v.call ? inRoom(v.call) : undefined
  set({ inviting: { ...v, busy: true, why: '' } }); void save()
  const c = await make(b, 'few', { club: cleanName(v.club, 30) || undefined, from: base.id, pal: base.id, fresh: v.fresh || undefined, bring: v.bring, calls: third ? [third.id] : undefined, share: base.share, show: base.show, place: base.place }); S.rooms = [...S.rooms, c]
  resend(c); c.dirty = [`me-${c.me}`]; if (!(await settled(c))) return set({ inviting: { ...v, busy: false, why: offline('Starting a club') } })
  asking(c); await save(true); set({ inviting: null, sheet: '', next: '', rsel: base.id, rall: false }); say(`${name} is asked. ${third ? `When they say yes, ${mate(third)?.name || 'your friend'} is invited too.` : 'It becomes a club when they say yes.'}`, 6000)
}
/** The friend has said yes, so everything goes over. Their card has to be here first, because it says whether their notes come too. */
function agreed(c: Room) {
  const base = c.from && inRoom(c.from), p = there(c)[0]; if (!base || !live(c) || !p?.name) return
  const name = mate(base)?.name || 'Your friend', at = S.rsel === base.id, more = !c.calls?.length; carry(base, c, { id: p.id, bring: p.bring !== false }); if (at) S.rsel = c.id; ring(c); if (S.tab !== 'reader') say(`${name} said yes. ${c.copy.title} is a book club now${more ? ', so you can invite the others' : ''}.`, 7000)
}
const ring = (c: Room) => { for (const id of c.calls ?? []) { const r = inRoom(id); if (r) mark(r, `next-${c.id}`) } }
/** The friend doesn't answer, so the club starts without them. They can still come later. */
export function goAhead(c: Room) { const base = c.from && inRoom(c.from); if (!base) return; const name = mate(base)?.name || 'Your friend'; c.calls = [...(c.calls ?? []), base.id]; move(base, c, c.bring !== false); ring(c); set({ rsel: c.id }); say(`${c.copy.title} is a book club now. ${name} can still join.`, 6000); void save(true) }
/** Takes the book out of a room that goes on without it. My notes there are only mine again, except those that go along. */
function letGo(base: Room, go = new Set<string>(), to?: Room): string[] {
  const mine = S.moments.filter((m) => m.room === base.id).map((m) => m.id), ids = [...mine, ...base.feels.filter((f) => f.by === base.me).map((f) => f.id), ...(base.plans.some((p) => p.by === base.me) ? [`plan-${base.me}`] : [])]
  S.moments = S.moments.map((m) => (m.room === base.id ? { ...m, room: to && go.has(m.id) ? to.id : undefined } : m)); base.feels = []; base.plans = []; base.moved = to?.id ?? base.id
  // Notes from someone who had left before can't go along, because only they could send them. They stay on this reader's pages.
  if (!there(base).length && base.notes.length && base.who === 'one') { if (to?.fresh) for (const n of base.notes) delete n.open; return ids }
  for (const n of base.notes) { if (n.open) (base.opened ??= {})[n.id] = n.open; if (n.kind === 'voice' && !go.has(n.id)) dropAudio(n.id) } base.notes = []; base.want = []; base.book = ''; return ids
}
/** Takes the book over to its new room. With `to`, a friend comes along, and what they bring is here already. */
function carry(base: Room, c: Room, to?: { id: string; bring: boolean }) {
  const them = mate(base), theirs = to && them ? base.notes.filter((n) => n.by === them.id) : [], go = goes(S.moments.filter((m) => m.room === base.id), theirs, c.bring !== false, !!to?.bring), feels = to ? base.feels.filter((f) => f.by === base.me && go.has(f.to)) : [], plan = to && base.plans.find((p) => p.by === base.me)
  delete c.from; delete c.asking; delete c.draft; for (const x of S.rooms) if (x !== c && x.from === base.id && live(x)) callOff(x)
  c.book = base.book; c.readAt = base.readAt; if (to) c.asked = base.asked; if (base.mine) c.mine = true
  // They're here already, so nobody has to wait for them. The friend's own device sends them to the others.
  if (to) for (const n of theirs) if (go.has(n.id)) { const had = c.notes.find((x) => x.id === n.id), now = { open: c.fresh ? undefined : n.open, sound: n.sound }; if (had) Object.assign(had, now); else c.notes.push({ ...n, by: to.id, ...now }) }
  c.feels.push(...feels.map((f) => ({ ...f, id: `feel-${f.to}-${c.me}`, by: c.me }))); if (plan) c.plans.push({ ...plan, by: c.me })
  const old = letGo(base, go, c); base.asks = base.asks?.filter((a) => a.id !== c.id); if (to) base.old = old
  mark(base, `me-${base.me}`, `next-${c.id}`, ...(base.mine ? [`state-${base.me}`] : []), ...(to ? [] : old))
  if (c.fresh && c.book) startAfresh(c.book)
  mark(c, `me-${c.me}`, ...(plan ? [`plan-${c.me}`] : []), ...c.feels.filter((f) => f.by === c.me).map((f) => f.id), ...(c.mine ? [`state-${c.me}`] : []), ...S.moments.filter((m) => m.room === c.id || (c.mine && m.book === c.book)).map((m) => m.id))
  fit(c); tidy(base); tune(); tellPlace(c, true); refresh(); set({}); void save()
}
/** The same, on my own. The old room is left behind, unless a friendship or a club still needs it. */
function move(base: Room, c: Room, bring: boolean) {
  c.bring = bring; carry(base, c); const at = S.rsel
  // My other device still has to follow from there
  if (base.mine) { if (base.who === 'one' && !there(base).length) base.over = true; return }
  if (base.who === 'one' && !there(base).length) { base.over = true; leaveRoom(base, base.notes.length ? 'keep' : 'take') }
  else if (base.who === 'few' && (base.hall || (!there(base).length && !S.rooms.some((x) => x.hall === base.id && live(x))))) leaveRoom(base, 'take')
  S.rsel = at
}
/** I don't read this book here any more, but the friendship or the club goes on. */
export function release(r: Room, how: 'keep' | 'take' = 'take') {
  const book = r.book, old = letGo(r); comeBack(book); mark(r, `me-${r.me}`, ...(how === 'take' ? old : [])); refresh(); set({ sheet: '', rsel: r.id }); void save(true)
}
/** What I shared for two leaves the relay once both have moved. Before that, the friend's device may still need it. */
function tidy(r: Room) { if (r.moved && r.old && (mate(r)?.moved || r.who === 'self')) { const l = r.old; delete r.old; mark(r, ...l) } }
/** Changes one's mind before the friend has answered. */
export function callOff(c: Room) { const at = S.rsel; c.over = true; leaveRoom(c, 'take'); set({ rsel: at }) }
/** The reader's other device follows by itself. */
const along = new Set<string>()
async function goAlong(base: Room, x: any) {
  if (along.has(base.id) || ![x.secret, x.me, x.token, x.own].every((k) => typeof k === 'string' && /^[\w-]{8,64}$/.test(k))) return; along.add(base.id)
  const c = await enter(x.secret, base.copy, x.who === 'one' ? 'one' : 'few', { pal: goodId(x.pal) ? x.pal : base.id, hall: goodId(x.hall) ? x.hall : undefined, me: x.me, token: x.token, own: x.own, mine: true, fresh: x.fresh === true || undefined, bring: x.bring === false ? false : undefined }); if (typeof c === 'string') base.seq = 0; else if (!base.moved) carry(base, c); along.delete(base.id)
}
/** They aren't told. The ask is simply put away. */
export const notNow = (base: Room, a: Ask) => { base.no = [...(base.no ?? []), a.id]; if (base.who === 'one') base.asks = base.asks?.filter((x) => x.id !== a.id); say(base.who === 'one' ? 'It’s been put away.' : `You can still find it under ${clubName(base)}, at the top.`, 5000); set({}); void save() }
/** Where a friend can be asked for another book: somewhere they still are. */
export const askIn = (f: Friend) => [...f.all].filter((r) => live(r) && !r.paused && there(r).length).sort((a, b) => recent(b) - recent(a))[0]
export const nameClub = (r: Room, club: string) => { r.club = cleanName(club, 30) || undefined; set({}); mark(r, `me-${r.me}`) }
/** Finds the book for a room: on the shelf already, or a free classic that can be added by itself. Otherwise the reader adds it. */
async function bringBook(r: Room) {
  let b = sameHere(r.copy); const c = CLASSICS.find((x) => x.file === r.copy.classic)
  if (!b && c && !alike(r.copy)) {
    onWay.add(r.id); set({})
    try { const q = await fetch(`./classics/${c.file}.epub`).catch(() => null); if (q?.ok) b = (await addBook(await q.blob(), { title: c.title, author: c.author })) ?? sameHere(r.copy) } finally { onWay.delete(r.id); set({}) }
  }
  if (b) useBook(r, b)
}
const onWay = new Set<string>()
/** The free classic is being added this very moment, so nobody has to look for a copy. */
export const coming = (r: Room) => onWay.has(r.id)
/** A book was added. If a room was waiting for it, that's where it goes. */
export function added(b: Book) { const r = CAN && rooms().find((x) => !bookOf(x.book) && !x.moved && (sameBook(b, x.copy) || alike(x.copy)?.id === b.id)); if (r) useBook(r, b) }
export function useBook(r: Room, b: Book) {
  const other = roomOf(b.id); if (other === r) return; if (other) return say(`${b.title} is already shared with ${withWhom(other)}.`)
  r.book = b.id; r.readAt = 0; if (r.last) { const h = r.last; delete r.last; follow(r, h) } mark(r, `me-${r.me}`); fit(r)
  // Notes of my own from another device waited for the book
  if (r.mine) { r.seq = 0; lines.get(r.id)?.send({ t: 'more', since: 0 }) }
  set({}); void save(); if (!sameBook(b, r.copy)) say('Your copy is a little different, so Storeys looks for each line by its words.', 6000); tellPlace(r, true)
}
/** The same book on the reader's own phone or computer, whether or not it's shared with someone. */
export const myDevice = (book: string) => { const r = roomOf(book); if (r?.who === 'self') set({ rsel: r.id, sheet: 'settings' }); else if (r) addDevice(r); else invite(book, 'self') }
/** Changes what's shared with a friend, in all your books together. */
export const setAll = (l: Room[], x: Parameters<typeof setRoom>[1]) => { for (const r of l) if (live(r)) setRoom(r, x) }
/** Ends it with a friend. Everything you share goes, and your books, progress and own notes stay in the Library. */
export function endFriend(f: Friend, keep: boolean) {
  for (const r of [...f.all]) { r.over = true; if (live(r)) leaveRoom(r, keep ? 'keep' : 'take'); else if (!keep) { for (const n of r.notes) if (n.kind === 'voice') dropAudio(n.id); S.rooms = S.rooms.filter((x) => x !== r) } }
  set({ rsel: '', sheet: '' }); refresh(); void save(true); say(f.p ? `You and ${f.name} don’t share books any more. Yours are all in your Library.` : 'The invite has been taken back.', 6000)
}
/** Stops sharing one book. The room where a club meets stays, because everyone's still in it. */
export const stop = (r: Room, how: 'keep' | 'take') => (r.who === 'few' && !r.hall ? release(r, how) : leaveRoom(r, how))
/** Leaves a club with all its books. */
export function leaveClub(c: Club, how: 'keep' | 'take') { const name = c.name; for (const r of [...c.all]) { r.over = true; leaveRoom(r, how) } set({ rsel: '', sheet: '' }); refresh(); void save(true); say(`You’ve left ${name}. Your books and your own notes are in your Library.`, 6000) }
/** Takes a book that isn't shared any more out of the shared library. */
export function putAway(r: Room) { if (stood(r)) return release(r); r.over = true; if (live(r)) return leaveRoom(r, 'keep'); if (!r.notes.length) S.rooms = S.rooms.filter((x) => x !== r); S.rsel = ''; refresh(); set({}); void save() }
export function leaveRoom(r: Room, how: 'keep' | 'take') {
  const club = pending(r); if (club) callOff(club)
  const next = r.over ? undefined : r.who === 'one' ? friendOf(r)?.rooms.find((x) => x !== r && live(x)) : r.hall ? clubOf(r)?.last : undefined, hall = r.hall ? hallOf(r) : undefined
  r.leaving = how; r.paused = false; asking(r); if (hall && !r.over) { hall.no = [...(hall.no ?? []), r.id]; mark(hall, bookId(r.id, hall.me)) } for (const id of r.calls ?? []) { const x = inRoom(id); if (x) mark(x, `next-${r.id}`) } set({ sheet: '', rsel: next && next !== r ? next.id : hall?.id ?? '' }); refresh(); tune(); void save()
  // Without a connection it's done as soon as there is one
  lines.get(r.id)?.send({ t: 'bye', take: how === 'take' })
}
function ended(r: Room) {
  const keep = r.leaving !== 'take', out = r.notes.filter((n) => !keep || (!n.open && !r.moved)); for (const n of out) if (n.kind === 'voice') dropAudio(n.id)
  S.moments = S.moments.map((m) => (m.room === r.id ? { ...m, room: undefined } : m)); r.notes = r.notes.filter((n) => !out.includes(n)); r.left = Date.now(); delete r.leaving; comeBack(r.book); r.token = r.own = ''; r.dirty = []; r.want = []
  // A book you finished together stays on the shared street
  if (!r.notes.length && (r.over || !(state(r).done && others(r).some((p) => p.done)))) S.rooms = S.rooms.filter((x) => x !== r); keyring.delete(r.id); tune(); refresh(); set({}); void save()
}

// ---- questions, plans and the end
export const askOf = (r: Room) => askNow(r, answered(r))
export const answersTo = (r: Room, n: number): { by: string; m: Moment }[] => [...S.moments.filter((m) => m.room === r.id && m.ask === n).map((m) => ({ by: r.me, m })), ...r.notes.filter((x) => x.ask === n).map((m) => ({ by: m.by, m: m as Moment }))]
export const lastWords = (r: Room) => { const me = state(r); return { open: r.notes.filter((n) => n.last && !sealed(n, 0, me)), shut: r.notes.filter((n) => n.last && sealed(n, 0, me)).length } }
/** Everyone's notes in the order of the pages, for going through a finished book again. */
export const allNotes = (book: string): Moment[] => inOrder<Moment>([...S.moments.filter((m) => m.book === book && m.kind !== 'mark' && m.ask === undefined), ...openNotes(book).filter((n) => n.kind !== 'mark'), ...around(book).flatMap((r) => lastWords(r).open)], (m) => (m.last ? Infinity : offsetOf(m)))
export const plan = (r: Room) => { const p = planOf(r); return p && Date.now() - +new Date(`${p.day}T23:59:59`) < 3 * 864e5 ? p : undefined }
export const whoReads = (book: string): Person[] => { const r = sharedOf(book); return r ? here(r) : [] }
export { readingNow, mate, here, others, nameOf, tintOf, shareWith, withWhom, personOf }
