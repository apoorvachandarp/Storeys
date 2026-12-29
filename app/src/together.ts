// Reading together: what is shared with whom, and how it gets there. The rules are in circle.ts, the locks in lock.ts and the connection in wire.ts.
import { sameBook, type Book, type Moment } from './core'
import { S, addBook, bookOf, charmIds, dropAudio, fileOf, go, leave, offsetOf, reader, refresh, removeQuietly, save, say, set, shelf, showMoment, update, visit } from './app'
import { askNow, dayText, fitKey, goodId, here, inOrder, nameOf, opens, others, personOf, placeOf, planOf, readCopy, readFeel, readHere, readNote, readPlan, readingNow, sameCopy, sameLine, sealed, shareWith, splitPlace, tintOf, withWhom, cleanName, type Copy, type Here, type Person, type Room, type Theirs } from './circle'
import { placeIn, type OnPage } from './engine'
import { addressOf, deviceLink, inviteLink, keyOf, lock, lockUp, openUp, random, readInvite, unlock, type Invite } from './lock'
import { CHARMS, CLASSICS } from './theme'
import { audioName } from './voice'
import { APPLE, HOMESCREEN, isDesk, isPhone, store } from './store'
import { Line, RELAY, ask } from './wire'

/** Only on the website, and only when it knows a relay. The apps can't reach the internet at all. */
export const CAN = !isPhone && !isDesk && !!RELAY
/** The charm for two can only be earned where reading together works. */
export const charmList = () => (CAN ? CHARMS : CHARMS.filter((c) => c.id !== 'lovebirds'))
export interface Inviting { book: string; who: Room['who']; gift: boolean; old: boolean; busy: boolean; room: string; link: string; why: string }
export interface Host { name: string; charm: string; copy: Copy; who: Room['who']; gift: boolean; tz: number | null }
export interface Joining { invite: Invite; state: 'look' | 'ready' | 'full' | 'gone' | 'off' | 'busy' | 'browser'; host: Host | null }

// ---- which rooms there are
const inRoom = (id: string) => S.rooms.find((r) => r.id === id)
export const live = (r: Room) => !r.left && !r.leaving
export const rooms = () => (CAN ? S.rooms.filter(live) : [])
/** The room for a book. A book has one at a time. */
export const roomOf = (book: string) => (book ? rooms().find((r) => r.book === book) : undefined)
/** With other people in mind, not just the reader's own devices. */
export const sharedOf = (book: string) => { const r = roomOf(book); return r && r.who !== 'self' ? r : undefined }
const around = (book: string) => S.rooms.filter((r) => r.book === book && !r.leaving)
export const chosen = () => rooms().find((r) => r.id === S.rsel) ?? [...rooms()].sort((a, b) => touched(b) - touched(a))[0]
const touched = (r: Room) => Math.max(r.made, r.readAt, bookOf(r.book)?.openedAt ?? 0)
const answered = (r: Room) => S.moments.filter((m) => m.room === r.id && m.ask !== undefined).map((m) => m.ask!)
const state = (r: Room) => { const b = bookOf(r.book); return { far: b?.far ?? 0, done: !!b && (b.status === 'finished' || !!b.finishedAt), answered: answered(r) } }
const atOf = (r: Room, n: Moment) => { const b = bookOf(r.book); return b ? placeOf(b.sections, n) : 0 }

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
    if (live(r)) { if (reading) r.readAt = Date.now() + skew; tellPlace(r) }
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
let away = false, gone = 0
/** Opens the connections that are needed and closes the others. */
export function tune() {
  if (!CAN) return
  const want = away ? [] : S.rooms.filter((r) => !r.left && (!r.paused || r.leaving)).sort((a, b) => touched(b) - touched(a)).slice(0, 8)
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
    told.delete(r.id); tellPlace(r); return
  }
  if (m.t === 'ev') { await events(r, m.evs, !catching.has(r.id)); return more(r, m) }
  if (m.t === 'who') { const was = m.left && personOf(r, m.left); r.seats = m.seats; r.maker = m.maker; await people(r, m.people); if (was && live(r)) quiet(`${was.name || 'Someone'} has left ${r.copy.title}.`); return done(r) }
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
    if (mine) again(r, e.id, x, to); else theirs(r, e.id, e.by, x, live)
  }
}
function theirs(r: Room, id: string, by: string, x: any, live: boolean) {
  let p = personOf(r, by); if (!p) r.people.push((p = { id: by, name: '', charm: 'cat', tz: null, copy: null, joined: Date.now(), on: false, here: null, left: true }))
  if (id === `me-${by}`) {
    if (!x) return; const first = !p.name, was = p.done; p.name = cleanName(x.name) || 'Your reader'; p.charm = charmIds.includes(x.charm) ? x.charm : 'cat'; p.copy = readCopy(x.copy); if (Number.isFinite(x.tz)) p.tz = x.tz; if (Number.isFinite(x.done)) p.done = x.done; else delete p.done
    if (live && first) quiet(`${p.name} is reading ${r.copy.title} with you.`); else if (live && p.done && !was) quiet(`${p.name} finished ${r.copy.title}.`); return
  }
  if (id.startsWith('feel-')) { r.feels = r.feels.filter((f) => f.id !== id); const f = readFeel(id, by, x); if (f) { r.feels.push(f); if (live && S.moments.some((m) => m.id === f.to)) quiet(`${p.name}: “${f.as}”`) } return }
  if (id === `plan-${by}`) { r.plans = r.plans.filter((q) => q.by !== by); const q = readPlan(by, x); if (q) { r.plans.push(q); if (live) quiet(`${p.name} would like to meet at ${q.label}${by_(q.day)}.`) } return }
  const had = r.notes.find((n) => n.id === id), n = x && readNote(id, by, x)
  if (!n) { if (had) { r.notes = r.notes.filter((z) => z !== had); r.want = r.want.filter((z) => z !== id); if (had.kind === 'voice') dropAudio(id); if (S.m === id && S.panel === 'moment') set({ panel: 'quiet', pick: null, m: '' }) } return }
  // The words of a recording come a little later than the recording, so a note can arrive twice
  if (had) Object.assign(had, { ...n, section: had.section, start: had.start, end: had.end, book: had.book }); else r.notes.push(n)
  if (n.kind === 'voice' && !had?.sound && !r.want.includes(id)) r.want.push(id)
  if (!had) { fit(r); if (live) { void sounds(r.id); announce(r, r.notes.find((z) => z.id === id)!) } }
}
/** Said on the street, never over a page. The Together page shows it all already. */
const quiet = (t: string, ms = 5000) => { if (S.tab !== 'reader' && S.tab !== 'together') say(t, ms) }
/** There, a note simply appears on its line. */
function announce(r: Room, n: Theirs) {
  const b = bookOf(r.book), who = nameOf(r, n.by); if (!live(r)) return
  const why = sealed(n, atOf(r, n), state(r)), mine = n.re && S.moments.some((m) => m.id === n.re), on = b ? ` in ${b.title}` : ''
  quiet(mine ? `${who} answered you${on}.` : n.ask !== undefined ? `${who} answered the question.` : n.last ? `${who} left some last words${on}.` : why ? `${who} left a note further on${on}.` : `${who} left a note on a page you’ve read${on}.`, 4500)
}
/** Something of mine, from another of my devices or from before. */
function again(r: Room, id: string, x: any, to: string) {
  if (r.dirty.includes(id)) return
  if (id === `me-${r.me}`) { if (['one', 'few', 'self'].includes(x?.who)) r.who = x.who; S.set.name ||= cleanName(x?.name); return }
  if (id === `state-${r.me}`) { const b = bookOf(r.book); if (x && b) update(b.id, { ...(x.done && b.status !== 'finished' && { status: 'finished', finishedAt: x.done, far: b.chars, pos: b.start }), ...(Array.isArray(x.marks) && { marks: x.marks.filter((m: any) => Number.isFinite(m?.at) && typeof m.text === 'string') }) }); return }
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
  const j = S.joining
  if (j?.state === 'busy' && r.secret === j.invite.secret && !r.born) { S.rooms = S.rooms.filter((x) => x !== r); tune(); return set({ joining: { ...j, state: why === 'full' ? 'full' : 'gone' } }) }
  if (why === 'gone') { if (r.leaving) return ended(r); r.make = true; resend(r); return void save() }
  if (['full', 'wrong', 'out'].includes(why)) { if (r.leaving) return ended(r); r.left = Date.now(); r.notes = r.notes.filter((n) => n.open); tune(); say(`You’re no longer sharing ${r.copy.title}. Your notes are still here.`, 6000); set({}); void save() }
}

// ---- what leaves
const wake = new Map<string, number>()
/** Something changed. It's sent when there's a connection, however long that takes. */
export function mark(r: Room, ...ids: string[]) {
  for (const id of ids) { if (!r.dirty.includes(id)) r.dirty.push(id); if (flying.has(r.id + id)) flying.set(r.id + id, false) }
  clearTimeout(wake.get(r.id)); wake.set(r.id, window.setTimeout(() => void flush(r.id), 60)); void save()
}
const resend = (r: Room) => { r.seq = 0; r.up = []; r.dirty = [...new Set([`me-${r.me}`, ...(r.mine ? [`state-${r.me}`] : []), ...r.plans.filter((p) => p.by === r.me).map(() => `plan-${r.me}`), ...r.feels.filter((f) => f.by === r.me).map((f) => f.id), ...S.moments.filter((m) => m.room === r.id || (r.mine && m.book === r.book)).map((m) => m.id), ...r.dirty])] }
const zone = () => -new Date().getTimezoneOffset()
const copyOf = (b: Book): Copy => ({ title: b.title, author: b.author, chars: b.chars, words: b.words, ...(b.print && { print: b.print }), ...(!b.print && { classic: CLASSICS.find((c) => c.title === b.title && c.author === b.author)?.file }) })
function content(r: Room, id: string): ['a' | 'b', object] | null {
  const b = bookOf(r.book)
  if (id === `me-${r.me}`) return ['a', { v: 1, name: S.set.name, charm: S.set.charm, tz: zone(), copy: b ? copyOf(b) : r.copy, who: r.who, gift: r.gift, ...(b?.finishedAt && { done: b.finishedAt }) }]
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
  let f: Blob; try { f = await store.getFile(audioName(id)) } catch { return true }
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
  if (fetching.has(id)) return; fetching.add(id)
  try {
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
export const setRoom = (r: Room, x: Partial<Pick<Room, 'show' | 'place' | 'paused' | 'asked'>>) => { Object.assign(r, x); if ('place' in x) tellPlace(r, true); if ('paused' in x) { if (r.paused) for (const p of r.people) p.on = false; tune() } refresh(); set({}); void save() }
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
export function bookGone(book: string) { for (const r of S.rooms.filter((x) => x.book === book)) { for (const n of r.notes) if (n.kind === 'voice') dropAudio(n.id); if (live(r)) leaveRoom(r, 'take'); else S.rooms = S.rooms.filter((x) => x !== r) } }

// ---- inviting and joining
export const HOME = () => location.origin + location.pathname
const until = async (f: () => boolean, ms: number) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((o) => setTimeout(o, 80)); return f() }
async function make(b: Book, who: Room['who'], x: Partial<Room>, secret = random(16)): Promise<Room> {
  const me = random(9); return { id: await addressOf(secret), secret, me, token: random(18), own: random(16), book: b.id, copy: copyOf(b), who, maker: me, seats: who === 'few' ? 8 : 2, made: Date.now(), born: 0, seq: 0, make: true, people: [], notes: [], feels: [], plans: [], dirty: [], up: [], want: [], share: true, show: true, place: true, readAt: b.openedAt, asked: 0, ...x }
}
export const invite = (book: string, who: Room['who'] = 'one') => { const r = sharedOf(book); set({ sheet: '', inviting: { book, who, gift: false, old: false, busy: false, room: r?.id ?? '', link: r && seatsLeft(r) > 0 ? linkOf(r) : '', why: '' } }) }
/** Notes from before stay private unless they're chosen as part of a gift. */
const shareOld = (r: Room, v: Inviting) => { if (v.gift && v.old) { S.moments = S.moments.map((m) => (m.book === r.book && m.kind !== 'mark' && m.ask === undefined ? { ...m, room: r.id } : m)); mark(r, ...S.moments.filter((m) => m.room === r.id).map((m) => m.id)) } }
/** Makes the room on the relay, then the link to it. */
export async function makeInvite() {
  const v = S.inviting, b = v && bookOf(v.book); if (!v || !b || v.busy) return
  const had = roomOf(v.book)
  if (had && v.who === 'self') return addDevice(had)
  if (had?.who === 'self' && v.who === 'one') { had.who = 'one'; had.gift = v.gift || undefined; shareOld(had, v); mark(had, `me-${had.me}`); return set({ rsel: had.id, inviting: { ...v, room: had.id, link: linkOf(had) } }) }
  if (had) return set({ inviting: { ...v, why: `${b.title} is already shared with ${withWhom(had)}. Leave that first, or choose another book.` } })
  set({ inviting: { ...v, busy: true, why: '' } }); void save()
  const r = await make(b, v.who, { gift: v.gift || undefined, ...(v.who === 'self' && { mine: true }) }); S.rooms = [...S.rooms, r]
  shareOld(r, v); resend(r); tune(); const ok = await until(() => connected(r) && !r.dirty.includes(`me-${r.me}`), 9000)
  if (!ok) { S.moments = S.moments.map((m) => (m.room === r.id ? { ...m, room: undefined } : m)); S.rooms = S.rooms.filter((x) => x !== r); tune(); return set({ inviting: { ...v, busy: false, why: navigator.onLine ? 'The relay can’t be reached just now. Try again in a minute.' : 'You’re offline. An invite needs a connection, only this once.' } }) }
  await save(true); set({ rsel: r.id, inviting: { ...v, busy: false, room: r.id, link: linkOf(r) } })
}
export const linkOf = (r: Room) => (r.who === 'self' ? deviceLink(HOME(), r.secret, r) : inviteLink(HOME(), r.secret))
/** The same reader on another device: from now on, private notes and bookmarks go along too, locked with a key only the reader has. */
export function addDevice(r: Room) { r.mine = true; resend(r); void flush(r.id); void save(); told.delete(r.id); tellPlace(r, true); set({ inviting: { book: r.book, who: 'self', gift: false, old: false, busy: false, room: r.id, link: deviceLink(HOME(), r.secret, r), why: '' } }) }
export const seatsLeft = (r: Room) => r.seats - r.people.filter((p) => !p.left).length
export const freeSeat = (r: Room, p: Person) => { if (lines.get(r.id)?.send({ t: 'free', id: p.id })) say(`${p.name || 'That reader'} can’t read along any more. The invite works again.`, 5000); else say('This needs a connection.') }
export const deviceText = (v: Invite) => deviceLink(HOME(), v.secret, v.mine!)
export const message = (r: Room) => { const t = r.copy.title, me = S.set.name; return r.who === 'self' ? `Storeys: ${t} on my other device` : r.gift ? `I left you some notes in ${t}. They open as you read.` : `Read ${t} with me${me ? `, ${me}` : ''}. We can leave each other notes on the lines.` }
export async function sendLink(link: string, r: Room) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ text: message(r), url: link }) } catch (e) { if (/abort|cancel/i.test(String(e))) return }
  await copyText(link, 'The link is copied. Paste it in a message.')
}
export async function copyText(t: string, then: string) { try { await navigator.clipboard.writeText(t); say(then, 4500) } catch (e) { console.warn(e); say('That couldn’t be copied. Hold the link to copy it yourself.', 5000) } }

export async function openInvite(text: string) {
  const v = readInvite(text); if (!v) return say('There’s no invite in that. Copy the whole link and try again.', 5000)
  if (!CAN) return say('Reading together works on the website.')
  const id = await addressOf(v.secret), had = inRoom(id)
  if (had && live(had)) { S.rsel = id; if (S.tab === 'reader') leave(); go('together'); return say(had.maker === had.me && !here(had).length ? 'This is your own invite. Send it to the person you’d like to read with.' : 'You’re already in this one.', 5000) }
  if (S.tab === 'reader') leave()
  set({ sheet: '', inviting: null, joining: { invite: v, state: 'look', host: null } })
  const to = (x: Partial<Joining>) => { if (S.joining?.invite === v) set({ joining: { ...S.joining, ...x } }) }
  try {
    const q = await ask(id, {}, 12000); if (q.status === 404) return to({ state: 'gone' }); if (!q.ok) return to({ state: 'off' })
    const x = await q.json(), card = x.card && (await openUp(await keyOf(v.secret, 'notes'), x.card, `${id}|${x.maker}|me-${x.maker}`)), copy = readCopy(card?.copy); if (!card || !copy) return to({ state: 'gone' })
    const host: Host = { name: cleanName(card.name) || 'Someone', charm: charmIds.includes(card.charm) ? card.charm : 'cat', copy, who: ['one', 'few', 'self'].includes(card.who) ? card.who : 'one', gift: card.gift === true, tz: Number.isFinite(card.tz) ? card.tz : null }
    to({ host, state: !v.mine && x.taken >= x.seats ? 'full' : APPLE && !HOMESCREEN ? 'browser' : 'ready' })
  } catch (e) { console.warn(e); to({ state: 'off' }) }
}
/** The same book on this device: the very same text, or at least one with the same name. */
export const sameHere = (c: Copy) => shelf().find((b) => sameBook(b, c)), alike = (c: Copy) => { const t = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return shelf().find((b) => t(b.title) === t(c.title)) }
export async function join() {
  const j = S.joining, h = j?.host; if (!j || !h || j.state === 'busy') return
  const at = sameHere(h.copy); if (at && roomOf(at.id)) return say(`You’re already reading ${at.title} with ${here(roomOf(at.id)!)[0]?.name ?? 'someone'}. Leave that first, under Together.`, 6000)
  set({ joining: { ...j, state: 'busy' } }); void save()
  const v = j.invite, me = v.mine?.me ?? random(9), r: Room = { ...(await make({ ...h.copy, id: '', openedAt: 0 } as unknown as Book, h.who, {}, v.secret)), me, ...(v.mine && { token: v.mine.token, own: v.mine.own, mine: true }), make: undefined, maker: '', copy: h.copy, gift: h.gift || undefined, dirty: v.mine ? [] : [`me-${me}`] }
  S.rooms = [...S.rooms, r]; tune()
  if (!(await until(() => r.born > 0 || !inRoom(r.id), 12000)) || !inRoom(r.id)) { if (inRoom(r.id)) { S.rooms = S.rooms.filter((x) => x !== r); tune(); set({ joining: { ...j, state: 'off' } }) } return }
  S.rsel = r.id; set({ joining: null }); go('together'); await save(true); await bringBook(r)
}
/** Finds the book for a room: on the shelf already, or a free classic that can be added by itself. Otherwise the reader adds it. */
async function bringBook(r: Room) {
  let b = sameHere(r.copy); const c = CLASSICS.find((x) => x.file === r.copy.classic)
  if (!b && c && !alike(r.copy)) { const q = await fetch(`./classics/${c.file}.epub`).catch(() => null); if (q?.ok) b = (await addBook(await q.blob(), { title: c.title, author: c.author })) ?? sameHere(r.copy) }
  if (b) useBook(r, b)
}
/** A book was added. If a room was waiting for it, that's where it goes. */
export function added(b: Book) { const r = CAN && rooms().find((x) => !bookOf(x.book) && (sameBook(b, x.copy) || alike(x.copy)?.id === b.id)); if (r) useBook(r, b) }
export function useBook(r: Room, b: Book) {
  const other = roomOf(b.id); if (other === r) return; if (other) return say(`${b.title} is already shared with ${withWhom(other)}.`)
  r.book = b.id; r.readAt = 0; if (r.last) { const h = r.last; delete r.last; follow(r, h) } mark(r, `me-${r.me}`); fit(r); S.sel = b.id
  // Notes of my own from another device waited for the book
  if (r.mine) { r.seq = 0; lines.get(r.id)?.send({ t: 'more', since: 0 }) }
  set({}); void save(); if (!sameBook(b, r.copy)) say('Your copy is a little different, so Storeys looks for each line by its words.', 6000); tellPlace(r, true)
}
export function leaveRoom(r: Room, how: 'keep' | 'take') {
  r.leaving = how; r.paused = false; set({ sheet: '' }); refresh(); tune(); void save()
  // Without a connection it's done as soon as there is one
  lines.get(r.id)?.send({ t: 'bye', take: how === 'take' })
}
function ended(r: Room) {
  const keep = r.leaving !== 'take', out = r.notes.filter((n) => !keep || !n.open); for (const n of out) if (n.kind === 'voice') dropAudio(n.id)
  S.moments = S.moments.map((m) => (m.room === r.id ? { ...m, room: undefined } : m)); r.notes = r.notes.filter((n) => !out.includes(n)); r.left = Date.now(); delete r.leaving; r.token = r.own = ''; r.dirty = []; r.want = []
  // A book you finished together stays on the shared street
  if (!r.notes.length && !(state(r).done && others(r).some((p) => p.done))) S.rooms = S.rooms.filter((x) => x !== r); keyring.delete(r.id); tune(); refresh(); set({}); void save()
}

// ---- questions, plans and the end
export const askOf = (r: Room) => askNow(r, answered(r))
export const answersTo = (r: Room, n: number): { by: string; m: Moment }[] => [...S.moments.filter((m) => m.room === r.id && m.ask === n).map((m) => ({ by: r.me, m })), ...r.notes.filter((x) => x.ask === n).map((m) => ({ by: m.by, m: m as Moment }))]
export const lastWords = (r: Room) => { const me = state(r); return { open: r.notes.filter((n) => n.last && !sealed(n, 0, me)), shut: r.notes.filter((n) => n.last && sealed(n, 0, me)).length } }
/** Everyone's notes in the order of the pages, for going through a finished book again. */
export const allNotes = (book: string): Moment[] => inOrder<Moment>([...S.moments.filter((m) => m.book === book && m.kind !== 'mark' && m.ask === undefined), ...openNotes(book).filter((n) => n.kind !== 'mark'), ...around(book).flatMap((r) => lastWords(r).open)], (m) => (m.last ? Infinity : offsetOf(m)))
export const plan = (r: Room) => { const p = planOf(r); return p && Date.now() - +new Date(`${p.day}T23:59:59`) < 3 * 864e5 ? p : undefined }
export const whoReads = (book: string): Person[] => { const r = sharedOf(book); return r ? here(r) : [] }
export { readingNow, here, others, nameOf, tintOf, shareWith, withWhom, personOf }
