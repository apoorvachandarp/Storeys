// What the app knows, and everything it can do.
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as Phone } from '@capacitor/app'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { distinct, addSpan, addTime, charmProgress, frontRow, dayKey, lastUsed, pickOf, sameBook, skyAt, squash, windowCount, windowFill, windowOf, windowStart, type Book, type Found, type Moment, type Session, type Span } from './core'
import { BookError, PictureBook, Reader, findIn, lineIn, measure, pictureAt, type Align, type Drag, type Look, type Page } from './engine'
import { fromPdf, fromPictures, isPdf, printOf } from './convert'
import { merge, notesText, pack, sendBackup, sendNotes, unpack } from './backup'
import { CHARMS, THEMES, TIMES, isDark, CLASSICS, LINES, QUESTIONS } from './theme'
import { artOf, someDog, type Dress } from './charm'
import { audioName, define, recording, speechToFetch, stayAwake, voice } from './voice'
import { steady } from './home'
import { APPLE, CAN_LINK, DEVICE, HOMESCREEN, LinkError, TOUCH, isAndroid, isIOS, isPhone, links, openedFile, shell, store, type Edges, type Handle, blursTop } from './store'
import { meaning, type Meaning } from './dict'
import { around } from './around'
import * as together from './together'
import type { Inviting, Joining } from './together'
import { inOrder, type Room, type Theirs } from './circle'

export interface Type { size: number; font: string; bold: boolean; align: Align; lead: number; margin: number; para: 'book' | 'indent' | 'space'; hyphens: boolean; spacing: number; openings: boolean; turn: 'slide' | 'fold' | 'instant' }
export const PLAIN: Type = { size: 21, font: 'gentium', bold: false, align: 'justify', lead: 2, margin: 1, para: 'book', hyphens: true, spacing: 0, openings: true, turn: 'slide' }
export const LEADS = [1.25, 1.38, 1.55, 1.75, 2]
export interface Settings extends Type { theme: number; frame: boolean; /** has been told how comics work */ comics: boolean; /** show notes on the page */ notes: boolean; /** say where you are with page numbers instead of a percentage */ pages: boolean; /** ask for a thought after reading */ prompt: boolean; /** open new books from their own files instead of keeping copies */ link: boolean; /** the book to ask about */ ask: string; /** the book being read, to return to if the phone closes the app */ open: string; charm: string; /** the colours and shape of each charm the reader changed */ looks: Record<string, Dress>; /** they chose a charm or a colour themselves */ dressed?: boolean; returned: boolean; seen: string[]; street: string[]; /** what friends see when reading together */ name: string }
interface Draft extends Pick<Moment, 're' | 'ask' | 'last'> { id: string; book: string; passage: Pick<Moment, 'section' | 'start' | 'end' | 'quote' | 'before' | 'after' | 'spot'> }
export const S = {
  ready: false, books: [] as Book[], moments: [] as Moment[], sessions: [] as Session[], draft: null as Draft | null,
  set: { ...PLAIN, theme: -1, frame: true, comics: false, notes: true, pages: false, prompt: true, link: false, ask: '', open: '', charm: 'dog', looks: {}, returned: false, seen: ['dog'], street: [], name: '' } as Settings,
  time: skyAt(Date.now()), W: innerWidth, H: innerHeight, T: 0, B: 0,
  /** books shared with other people, or with the reader's own devices */ rooms: [] as Room[], /** the one that's open on the Friends page */ rsel: '', /** all the books shared with one friend */ rall: false, /** says yes to a club, from the first page */ afresh: false, joining: null as Joining | null, inviting: null as Inviting | null,
  /** what's open on top of the Friends page */ sheet: '' as '' | 'settings' | 'leave' | 'plan' | 'paste' | 'ask' | 'answer' | 'install' | 'away' | 'next' | 'end' | 'copy' | 'yes' | 'over' | 'add' | 'all', /** the book to ask a friend for */ next: '', /** the ask being joined */ going: '', /** what should happen to a book that's shared already */ way: '' as '' | 'move' | 'club' | 'join', /** its shared notes come along */ bring: false, paste: '', plan: { p: 0, label: '', day: '' }, /** the note being answered in writing */ replying: '',
  tab: 'library' as 'library' | 'moments' | 'journey' | 'together' | 'reader' | 'welcome' | 'choose' | 'built' | 'finish' | 'replay' | 'words',
  sel: '', all: false, finding: false, find: '', q: '', charms: false, charmView: 'dog', /** the charm whose colours are being changed */ dress: '', months: false, jsel: 6, busy: '', toast: '', justLit: null as null | { id: string; from: number },
  /** the floor of the guide that's open, -1 for the whole building */ guide: null as number | null, /** the floors that were visited */ floors: [] as number[],
  /** a moment's own buttons are showing, or the two ways to answer it */ more: false as boolean | 'reply', edit: '', name: '', by: '', removing: false,
  /** a linked book whose file can't be used */ lost: null as { id: string; why: 'gone' | 'changed' } | null, /** linked books the last search couldn't look inside */ shut: 0,
  tabLook: 0, tabList: 0, word: '', fixing: '', visit: 0, look: '', found: [] as Found[], looking: false,
  book: '', panel: 'quiet' as 'quiet' | 'controls' | 'list' | 'search' | 'pick' | 'look' | 'rec' | 'write' | 'moment' | 'share' | 'define', meaning: null as Meaning | null, page: null as Page | null, pick: null as Span | null, back: null as number | null, win: null as number | null,
  m: '', text: '', secs: 0, levels: [] as number[], playing: false, prog: 0, card: 2, ri: 0, recWhy: '' as '' | 'page' | 'words' | 'ask', editing: false,
  full: false, dropping: false, scrub: null as number | null, hit: -1, inside: [] as { book: string; found: Found[] }[], diving: false, row: 0,
  /** the question being answered */ asked: '', /** how many others were asked for */ others: 0, line: null as Line | null, lines: 0, /** how tall the part above the keyboard is */ V: innerHeight,
}
export type State = typeof S
/** A line shown on the street. `classic` is its number when it comes from a free book. */
export interface Line { text: string; book: string; classic: number; at: number; length: number }
let redraw = () => {}
/** From here on it's a computer or a tablet: things sit in the middle instead of stretching. */
export const WIDE = 700
export const wide = () => S.W >= WIDE
/** Room for everything at once, on a computer or a tablet: bars along the top and bottom instead of sheets, and the whole street with its moments and week on one screen. */
export const desk = () => (S.W >= 900 && S.H >= 540) || (S.W >= WIDE && S.H >= 900)
/** A tablet held upright, or a tall window: the moments and the week go below the street instead of beside it. */
export const upright = () => S.W < 900 || S.H > S.W * 1.1
/** How wide the panels at the bottom are. */
export const sheetW = () => (wide() ? 600 : S.W)
export const onChange = (f: () => void) => { redraw = f }
export const set = (x: Partial<State>) => { Object.assign(S, x); redraw() }
export const bookOf = (id: string) => S.books.find((b) => b.id === id)
export const cur = () => bookOf(S.book)!
/** Books on the shelf. A removed book can leave its notes and progress behind. */
export const shelf = () => S.books.filter((b) => !b.gone)
export const count = (b: Book) => windowCount(b.words)
/** How full each window is. A finished book is lit from top to bottom. */
export const fills = (b: Book) => (b.status === 'finished' ? Array<number>(count(b)).fill(1) : windowFill(b.far, b.chars, count(b)))
/** Light to draw in a window. The one being read always shows a little. */
export const glow = (b: Book, f: number) => (f >= 1 ? 1 : f > 0 && b.status !== 'want' && b.far > b.start ? Math.max(f, 0.16) : 0)
export const lit = (b: Book) => fills(b).map((f) => f >= 1)
export const baseOf = (b: Book, section: number) => b.sections.slice(0, section).reduce((a, n) => a + n, 0)
export const offsetOf = (m: Moment) => { const b = bookOf(m.book); return b ? baseOf(b, m.section) + m.start : 0 }
export const winOfMoment = (m: Moment) => { const b = bookOf(m.book)!; return windowOf(offsetOf(m), b.chars, count(b)) }
/** Answers to a question aren't about a page, so they're not among these. */
export const momentsOf = (id: string) => S.moments.filter((m) => m.book === id && m.ask === undefined).sort((a, b) => offsetOf(a) - offsetOf(b) || a.at - b.at)
/** Moments with something said or written. Highlights don't turn a window pink. */
export const notesOf = (id: string) => momentsOf(id).filter((m) => m.kind !== 'mark')
/** Everything to show on the page. In a conversation, everyone gets one mark: the first thing they said. */
const onPaper = (id: string) => {
  if (!S.set.notes) return []; const mine = momentsOf(id), others = together.onPage(id); if (!others.length) return mine.filter((m) => !m.re)
  const all = inOrder([...mine, ...others], offsetOf), at = new Map<string, string>(), said = new Set<string>()
  return all.filter((m) => { const root = (m.re && at.get(m.re)) || m.id, who = `${root} ${(m as unknown as Theirs).by ?? ''}`; at.set(m.id, root); if (said.has(who)) return false; said.add(who); return true })
}
export const refresh = () => reader?.setMoments(onPaper(S.book))
export const pct = (b: Book, o = b.pos) => Math.min(100, Math.round((100 * o) / b.chars))
/** The five books in front, in their fixed places. */
export const street = () => frontRow(S.set.street, shelf()).map((id) => bookOf(id)!)
const seat = (id = '') => {
  S.set.street = frontRow(S.set.street, shelf(), id)
  // No two buildings in front share a colour. The ones already there keep theirs.
  const now = distinct(S.set.street.filter((x) => x !== id).concat(S.set.street.includes(id) ? id : []).map((x) => ({ id: x, color: bookOf(x)!.color })))
  S.books = S.books.map((b) => (now.has(b.id) && now.get(b.id) !== b.color ? { ...b, color: now.get(b.id)! } : b))
}
const latest = () => street().sort((a, b) => lastUsed(b) - lastUsed(a))[0]?.id ?? ''
export const T = () => TIMES[S.time]!
export const charmState = () => charmProgress(S.books, S.moments, S.sessions, S.set.returned, together.pairs())
export const charmIds = CHARMS.map((c) => c.id)

let saving = 0, dirty = false, chain = Promise.resolve()
// Storeys open twice: only the one being used may save, or the other would put its older library back. It loads again when it's next looked at.
let stale = false
const tabs = !isPhone && 'BroadcastChannel' in window ? new BroadcastChannel('storeys') : null
if (tabs) {
  tabs.onmessage = () => { if (stale || (document.hasFocus() && !document.hidden) || S.recWhy) return; stale = true; together.rest() }
  const fresh = () => { if (stale && !document.hidden) location.reload() }
  addEventListener('focus', fresh); addEventListener('pointerdown', fresh, true); document.addEventListener('visibilitychange', fresh)
}
const flush = () => {
  clearTimeout(saving); saving = 0; if (!dirty || stale) return chain; dirty = false; tabs?.postMessage('saved')
  const json = JSON.stringify({ v: 3, books: S.books, moments: S.moments, sessions: S.sessions, set: S.set, draft: S.draft, rooms: S.rooms })
  return (chain = chain.then(() => store.save(json)).catch((e) => { console.error(e); dirty = true; say('Couldn’t save just now. Check that your ' + DEVICE + ' has free space.') }))
}
export const save = (now = false) => { dirty = true; if (now) return flush(); if (!saving) saving = window.setTimeout(() => void flush(), 800); return chain }
export const update = (id: string, x: Partial<Book>) => { S.books = S.books.map((b) => (b.id === id ? { ...b, ...x } : b)) }
let toastT = 0
export function say(toast: string, ms = 3400) { clearTimeout(toastT); set({ toast }); toastT = window.setTimeout(() => set({ toast: '' }), ms); if (ms > 5000) addEventListener('pointerdown', () => { if (S.toast === toast) set({ toast: '' }) }, { once: true, capture: true }) }
const buzz = () => { if (isPhone) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}) }

export async function start() {
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:max(env(safe-area-inset-top,0px),var(--edge-t,0px)) 0 max(env(safe-area-inset-bottom,0px),var(--edge-b,0px))'; document.body.append(probe)
  // A tablet's clock is on the left, right above the titles, so it gets a little more room. Titles also stay clear of the blur under the clock
  const under = (t: number) => (t && innerWidth >= 700 ? Math.max(t, 34) : t) + (t && blursTop() ? 18 : 0)
  const fit = () => { document.documentElement.classList.toggle('wide', innerWidth >= WIDE); const c = getComputedStyle(probe)
    // The keyboard makes an Android window shorter. On a tablet that mustn't change the page behind what's being typed, so the app keeps its height and the keyboard covers its lower part.
    // From an iPhone's Home Screen the page is laid out without the part under the clock, which would leave an empty strip at the bottom. So there the app is always given the whole screen's height.
    // It mustn't be taken back when the window then says it's taller: that's only because of this height, and the two would keep changing each other. On a phone the keyboard doesn't change it either.
    const whole = !APPLE || !HOMESCREEN ? 0 : innerWidth === screen.width ? screen.height : innerWidth === screen.height ? screen.width : 0, fills = whole > 0 && (screen.width < 600 || whole - innerHeight <= 70), all = fills ? whole : innerHeight
    const held = desk() && innerWidth === S.W && all < S.H && (S.editing || !!document.activeElement?.matches('input,textarea')); document.getElementById('app')!.style.height = held ? `${S.H}px` : fills ? `${all}px` : ''; set({ W: innerWidth, H: held ? S.H : all, V: Math.min(all, visualViewport?.height ?? all), T: under(parseFloat(c.paddingTop) || 0), B: held ? S.B : parseFloat(c.paddingBottom) || 0 }); if (desk() && S.panel === 'controls') set({ panel: 'quiet', win: null }) }
  if (isAndroid) { const put = (e: Edges) => { const s = document.documentElement.style; s.setProperty('--edge-t', `${e.top}px`); s.setProperty('--edge-b', `${e.bottom}px`) }; void shell.addListener('edges', put); void shell.edges().then(put) }
  // The phone reports its safe edges a moment after the page loads, so watch the probe itself
  if (APPLE && HOMESCREEN) steady()
  addEventListener('resize', fit); visualViewport?.addEventListener('resize', fit); new ResizeObserver(fit).observe(probe, { box: 'border-box' }); fit()
  let json: string | null = null
  try { json = await store.load() } catch (e) { console.error(e) }
  if (json) { const d = JSON.parse(json); Object.assign(S, { books: d.books, moments: d.moments, sessions: d.sessions, draft: d.draft ?? null, set: { ...S.set, ...d.set }, rooms: d.rooms ?? [] }); for (const r of S.rooms) for (const p of r.people) p.on = false }
  // The cat used to be the starting charm, so older saves have it without anyone choosing it
  const v = json ? JSON.parse(json).v : 3
  // Type settings were simpler before
  if (v < 3) { const o = S.set as any; o.font = o.serif === false ? 'gabarito' : 'gentium'; o.align = o.justify === false ? 'start' : 'justify'; o.lead = Math.min(3, (o.lead ?? 1) + 1); delete o.serif; delete o.justify; S.books = S.books.map((b) => ({ ...b, far: b.status === 'finished' ? b.chars : b.pos })); void save() }
  if (v < 2) { if (S.set.charm === 'cat') S.set.charm = 'dog'; S.books = S.books.map((b) => (b.author === 'Unknown author' ? { ...b, author: '' } : b)); void save() }
  // Nobody starts with the same dog. One that was here before gets a look of its own too.
  if (!S.set.looks.dog) { S.set.looks = { ...S.set.looks, dog: someDog() }; void save() }
  set({ charmView: S.set.charm })
  seat()
  set({ ready: true, tab: shelf().length ? 'library' : 'welcome', sel: latest() })
  const o = bookOf(S.set.open); if (o && !o.gone && Date.now() - o.openedAt < 12 * 36e5 && (!o.link || (await links.allowed(nameIn(o.id))))) openBook(o.id)
  around(); together.awake()
  await voice.listen({ level: (l, s) => { if (S.panel === 'rec' || (S.recWhy && S.recWhy !== 'page')) { S.levels.push(l); if (S.levels.length > 600) S.levels = S.levels.filter((_, i) => i % 2); set({ secs: s }) } }, interrupted: (x) => { void keepVoice(x, true) } })
  void recover()
  setInterval(tick, 15000)
  addEventListener('pointerdown', () => { active = Date.now() }, true)
  const hide = () => { if (document.hidden) { credit(); void save(true) } else { active = Date.now(); mark = Date.now(); set({ time: skyAt(Date.now()) }); bars() } }
  document.addEventListener('visibilitychange', hide)
  if (isPhone) { void Phone.addListener('pause', () => { void save(true) }); void Phone.addListener('appUrlOpen', ({ url }) => { void opened(url) }); void Phone.getLaunchUrl().then((x) => { if (x?.url) void opened(x.url) }) }
}
let soon = 0, later = 0, tinted = ''
/** From an iPhone's Home Screen, iOS paints the band behind the clock in the page's own colour. So that has to be whatever is at the top of the screen, or there's a dark band above a light sky. */
export function tint() { if (APPLE && HOMESCREEN && !soon) soon = window.setTimeout(() => paint(), 60) }
function paint(again = false) {
  if (!again) soon = 0; let left = 1; const mix = [0, 0, 0]
  for (const e of document.elementsFromPoint(innerWidth / 2, 1)) {
    if (e === document.body || e === document.documentElement) break
    const s = getComputedStyle(e), c = (s.backgroundImage.match(/gradient\([^r]*(rgba?\([^)]*\))/)?.[1] ?? s.backgroundColor).match(/[\d.]+/g)?.map(Number); if (!c || c.length < 3) continue
    const a = c[3] ?? 1; for (let i = 0; i < 3; i++) mix[i]! += c[i]! * a * left; left *= 1 - a; if (left < 0.02) break
  }
  const [r, g, b] = mix.map((x) => Math.round(x / (1 - left))), now = `${r} ${g} ${b}`; if (left > 0.5 || (now === tinted && !again)) return
  // Once more a little later: the sky may still have been changing, and iOS sometimes misses the first change. The first time it's a hair different, so that it is a change
  const same = now === tinted; tinted = now; document.documentElement.style.background = document.body.style.background = again && same ? `rgb(${now})` : `rgb(${r} ${g} ${b! ^ 1})`
  clearTimeout(later); if (!again || !same) later = window.setTimeout(paint, 500, true)
}
export function bars() {
  if (!isPhone) return
  const light = S.guide !== null ? S.guide >= 0 || S.time === 3 : S.finding || S.charms ? true : S.dress ? S.time === 3 : S.tab === 'reader' ? S.set.frame || isDark(themeOf()) : S.tab === 'moments' || S.tab === 'finish' ? false : S.tab === 'choose' ? true : S.time === 3
  void SystemBars.setStyle({ style: light ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

// ---- books
const nameIn = (id: string) => `books/${id}.epub`
/** The book itself, from the copy or from the reader's own file. */
async function bookFile(b: Book, ask = false): Promise<Blob> {
  if (b.link && ask && !(await links.ask(nameIn(b.id)))) throw new LinkError('ask', b.link.name)
  const f = await store.getFile(nameIn(b.id)); if (!b.link) return f
  const { size, lastModified: at } = f as File
  if (size !== b.link.size || at !== b.link.at) {
    // Saved again since. New details about the book are fine, but other words would put every note in the wrong place.
    const m = await measure(f).catch(() => null); if (!m || !sameBook(b, { ...m, print: b.print })) throw new LinkError('changed', b.link.name)
    update(b.id, { link: { ...b.link, size, at } }); void save()
  }
  return f
}
export const fileOf = bookFile
/** Keeps a copy of the book, or only remembers where its file is. */
async function putBook(id: string, file: Blob, h?: Handle): Promise<Book['link']> {
  if (!h) { await store.putFile(nameIn(id), file); return undefined }
  await links.put(nameIn(id), h); return { name: h.name, size: file.size, at: (file as File).lastModified }
}
const locked = async () => { const o: Book[] = []; for (const b of shelf()) if (b.link && !(await links.allowed(nameIn(b.id)))) o.push(b); return o }
/** Asks for the linked files the browser has closed off. Usually one answer opens them all. */
async function unlock() { for (const b of await locked()) if (!(await links.ask(nameIn(b.id)))) return }
export const searchLocked = async () => { await unlock(); void searchAll(S.find) }
const BOOKS = [{ description: 'Books', accept: { 'application/epub+zip': ['.epub'], 'application/pdf': ['.pdf'] } }]
const pickHandle = async (types = BOOKS): Promise<Handle | null> => { try { return (await (window as any).showOpenFilePicker({ types }))[0] ?? null } catch { return null } }
/** Points a book at the reader's file. It has to hold the same words, or every note would be in the wrong place. */
export async function linkBook(id: string, open = false) {
  const b = bookOf(id), h = b && (await pickHandle([{ description: 'Books', accept: { 'application/epub+zip': ['.epub'] } } as (typeof BOOKS)[number]])); if (!b || !h) return
  set({ busy: 'Checking the file…' })
  try {
    const f = await h.getFile(), m = await measure(f).catch(() => null); set({ busy: '' })
    if (!m || !sameBook(b, { ...m, print: b.print })) return say(`${f.name} isn’t the same edition of ${b.title}, so your notes wouldn’t fit it.`)
    update(id, { link: await putBook(id, f, h) }); set({ lost: null, edit: '', editing: false }); await save(true)
    if (open) openBook(id); else say(`${b.title} now opens from ${f.name}.`)
  } catch (e) { console.error(e); set({ busy: '' }); say('That file couldn’t be read.') }
}
/** The other way round: the file can then be moved or deleted. */
export async function copyBook(id: string) {
  const b = bookOf(id); if (!b?.link) return
  try { await putBook(id, new Blob([await (await bookFile(b, true)).arrayBuffer()], { type: 'application/epub+zip' })); update(id, { link: undefined }); set({ edit: '', editing: false }); await save(true); say(`Storeys now keeps its own copy of ${b.title}.`) } catch (e) { set({ edit: '', editing: false }); unopened(b, e) }
}
function unopened(b: Book, e: unknown) {
  if (!(e instanceof LinkError)) { console.error(e); return say(e instanceof BookError ? e.message : 'This book couldn’t be opened.') }
  if (e.why === 'ask') say(`Your browser needs your permission to read ${e.file}. Open the book again and choose Allow.`); else set({ lost: { id: b.id, why: e.why } })
}
export async function addBook(file: Blob, from?: { title: string; author: string }, h?: Handle | null): Promise<Book | null> {
  if (S.busy) return null
  set({ busy: 'Building it…' })
  const id = crypto.randomUUID()
  try {
    let print: string | undefined, said = -1; const name = (file as File).name, tell = (what: string) => (f: number) => { const n = Math.round(f * 100); if (n !== said) { said = n; set({ busy: `${what}, ${n}%` }) } }
    void stayAwake(true).catch(() => {})
    if (await isPdf(file)) { const f = file; print = await printOf(f); file = await fromPdf(f, tell('Turning the PDF into a book')) }
    const m = await measure(file, tell('Building it')).catch(async (e) => {
      if (!(e instanceof PictureBook) || print) throw e
      const f = file; print = await printOf(f); file = await fromPictures(f, tell('Preparing the pictures')); return measure(file)
    })
    // Some files, mostly automatic scans, don't say what they are. Start from the file's name.
    const title = from?.title ?? (m.title || fileTitle(name))
    const same = S.books.find((b) => sameBook(b, { ...m, print }) && (print || b.title === title || !m.title))
    // A PDF or a comic has just been turned into something else, so that has to be kept
    const own = h && S.set.link && !print ? h : undefined; if (h && S.set.link && print) say('PDFs and comics are turned into a book first, so Storeys keeps its own version of this one.')
    if (same?.gone) { update(same.id, { link: await putBook(same.id, file, own), gone: undefined, addedAt: Date.now() }); seat(same.id); set({ busy: '', sel: same.id }); await save(true); together.added(bookOf(same.id)!); return bookOf(same.id)! }
    if (same) { set({ busy: '', sel: same.id }); say(`${same.title} is already on your street.`); return null }
    const link = await putBook(id, file, own)
    const b: Book = { id, title, author: from?.author ?? m.author, words: m.words, chars: m.chars, sections: m.sections, chapters: m.chapters, lang: m.lang, start: m.start, pos: m.begin, color: S.books.length % 5, status: 'want', addedAt: Date.now(), openedAt: 0, spans: m.begin ? [[0, m.begin]] : [], far: m.begin, ...(print && { print }), ...(link && { link }) }
    S.books = [...S.books, b]; seat(id); set({ busy: '', sel: id }); await save(true); if (!isPhone) void navigator.storage?.persist?.().catch(() => {}); together.added(b); return b
  } catch (e) {
    console.error(e); set({ busy: '' }); say(e instanceof BookError ? e.message : 'That book couldn’t be added. Check that your ' + DEVICE + ' has free space.'); return null
  } finally { if (S.tab !== 'reader') void stayAwake(false).catch(() => {}) }
}
const fileTitle = (n = '') => squash(n.replace(/\.(epub|pdf)$/i, '').replace(/[_+]+/g, ' ')) || 'Untitled'
export function editBook(id: string) { const b = bookOf(id); if (b) { stopSound(); set({ edit: id, name: b.title === 'Untitled' ? '' : b.title, by: b.author, editing: true, removing: false }) } }
export const closeEdit = () => set({ edit: '', editing: false })
export function saveEdit() { if (!S.name.trim()) return; update(S.edit, { title: squash(S.name), author: squash(S.by) }); closeEdit(); void save(true) }
/** Puts the bookmark back at the front and the lights out. Notes stay. */
/** Begins a book again for a book club. The earlier place is put aside. */
export function startAfresh(id: string) { const b = bookOf(id)!, { pos, far, spans, status, startedAt, finishedAt } = b; update(id, { was: b.was ?? { pos, far, spans, status, startedAt, finishedAt }, pos: b.start, far: b.start, spans: [], status: 'reading', startedAt: Date.now(), finishedAt: undefined }) }
/** The club is over, so the earlier place comes back, unless the reader has got further since. */
export function comeBack(id: string) { const b = bookOf(id), w = b?.was; if (!b || !w) return; update(id, { ...(w.far > b.far || w.status === 'finished' ? w : {}), was: undefined }) }
export function startAgain(id: string) {
  const b = bookOf(id); if (!b) return
  const at = Math.max(b.start, b.chapters.find((c, i) => (b.chapters[i + 1]?.offset ?? b.chars) - c.offset > 1500)?.offset ?? b.start)
  update(id, { pos: at, far: at, spans: [], status: 'reading' }); closeEdit(); say(`${b.title} is back at the beginning.`); void save(true)
}
/** Takes a book off the shelf. Its notes and progress stay unless `all` is asked for. */
export async function removeBook(id: string, all: boolean) {
  const b = bookOf(id), ms = S.moments.filter((m) => m.book === id); if (!b) return
  if (all) together.bookGone(id)
  if (all) { S.books = S.books.filter((x) => x.id !== id); S.moments = S.moments.filter((m) => m.book !== id); S.sessions = S.sessions.filter((x) => x.book !== id); if (!S.books.length && S.set.charm === 'cat') S.set.charm = 'dog' } else update(id, { gone: true })
  if (S.set.ask === id) S.set.ask = ''
  seat(); set({ edit: '', editing: false, removing: false, tab: shelf().length ? 'library' : 'welcome', all: S.all && shelf().length > 0, sel: latest() }); bars()
  await save(true); await store.delFile(`books/${id}.epub`); if (all) for (const m of ms) if (m.kind === 'voice') await store.delFile(audioName(m.id))
}
let lastUrl = ''
/** A book sent here from Files, Mail or another app. */
async function opened(url: string) {
  if (!/^(file|content):/.test(url) || url === lastUrl) return
  lastUrl = url
  let f: File; try { f = await openedFile(url) } catch (e) { console.warn(e); return }
  await addFile(f); lastUrl = ''; if (url.startsWith('file:')) void store.delFile(url)
}
/** A book or a backup from outside: dropped on the window, or opened with this app. */
export async function addFile(f: File, h?: Handle | null) {
  if (S.recWhy) await keep(); if (S.tab === 'reader') leave()
  S.edit = ''; S.finding = S.charms = false
  if (/\.zip$/i.test(f.name)) return restore(f)
  const b = await addBook(f, undefined, h); if (b) shown(b)
}
// ---- keeping it safe
export async function backUp() {
  if (S.busy) return
  await unlock(); set({ busy: 'Packing your library…' })
  try { const { file, missing } = await pack({ books: S.books, moments: S.moments, sessions: S.sessions, set: S.set, rooms: S.rooms }, (f) => set({ busy: `Packing your library, ${Math.round(f * 100)}%` }), bookFile); set({ busy: '' }); if (missing) say(`${missing} ${missing === 1 ? 'file' : 'files'} couldn’t be read, so the backup is without ${missing === 1 ? 'it' : 'them'}.`); await sendBackup(file) } catch (e) { set({ busy: '' }); if (!/cancel/i.test(String(e))) { console.error(e); say('The backup couldn’t be made. Check that your ' + DEVICE + ' has free space.') } }
}
export async function restore(file: Blob) {
  if (S.busy) return
  set({ busy: 'Opening your backup…' })
  try {
    const { kept, read } = await unpack(file), m = merge(S, kept); let lost = 0
    for (const b of kept.books) {
      delete b.link // The backup holds the book itself
      const here = m.newBooks.includes(b) ? b : S.books.find((n) => n.gone && (n.id === b.id || sameBook(n, b))); if (!here || b.gone) continue
      const f = await read(`books/${b.id}.epub`); if (f) await store.putFile(`books/${here.id}.epub`, f); else { lost++; if (here === b) b.gone = true }
      if (f && here !== b) m.books = m.books.map((x) => (x.id === here.id ? { ...x, gone: undefined, link: undefined } : x))
    }
    for (const x of m.newMoments) if (x.kind === 'voice') { const f = await read(audioName(x.id)); if (f) await store.putFile(audioName(x.id), f); else lost++ }
    for (const r of m.newRooms) for (const n of r.notes) if (n.kind === 'voice' && n.sound === 'here') { const f = await read(audioName(n.id)); if (f) await store.putFile(audioName(n.id), f); else { delete n.sound; r.want.push(n.id) } }
    Object.assign(S, { books: m.books, moments: m.moments, sessions: m.sessions, rooms: [...S.rooms, ...m.newRooms] }); if (!S.set.name && kept.name) S.set.name = kept.name
    // The same charm as before on a new device, unless this one was already dressed
    if (!S.set.dressed) { S.set.looks = { ...S.set.looks, ...kept.looks }; if (charmIds.includes(kept.charm ?? '')) S.set.charm = kept.charm! }
    seat(); await save(true); together.tune()
    const n = m.newBooks.length, k = m.newMoments.length
    set({ busy: '', tab: shelf().length ? 'library' : 'welcome', all: false, sel: latest() }); bars()
    say(!n && !k ? 'Everything in that backup is already here.' : `Brought back ${n} ${n === 1 ? 'book' : 'books'} and ${k} ${k === 1 ? 'note' : 'notes'}.${lost ? ` ${lost} files were missing from it.` : ''}`)
  } catch (e) { console.error(e); set({ busy: '' }); say('That file isn’t a backup from this app, or it’s damaged.') }
}
export const pickBackup = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip,application/zip'; i.onchange = () => { const f = i.files?.[0]; if (f) void restore(f) }; i.click() }
export async function shareNotes() {
  if (!S.moments.length) return say('There are no notes yet.')
  try { await sendNotes(notesText(S.books, momentsOf, (m) => pct(bookOf(m.book)!, offsetOf(m)))) } catch (e) { if (!/cancel/i.test(String(e))) { console.error(e); say('Your notes couldn’t be shared.') } }
}
/** The first book gets its own welcome, which also introduces the cat. */
export function shown(b: Book) {
  if (!b.author) editBook(b.id)
  S.set.seen = [...S.set.seen, 'cat']; set({ tab: 'built', sel: b.id }); void save()
}
export const pickFile = async (after: (b: Book) => void) => {
  if (CAN_LINK && S.set.link) { const h = await pickHandle(); if (h) { const b = await addBook(await h.getFile(), undefined, h); if (b) after(b) } return }
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.epub,.pdf,application/epub+zip,application/pdf'
  i.onchange = async () => { const f = i.files?.[0]; if (f) { const b = await addBook(f); if (b) after(b) } }
  i.click()
}
export async function addClassic(file: string, title: string, author: string) {
  const r = await fetch(`./classics/${file}.epub`), b = await addBook(await r.blob(), { title, author })
  if (b) shown(b)
}

// ---- reading
let reader: Reader | null = null, active = Date.now(), mark = Date.now(), pageAt = 0, litBefore = 0, host: HTMLElement | null = null
export const themeOf = () => (S.set.theme < 0 ? S.time : S.set.theme)
const look = (): Look => { const i = themeOf(), [, bg, ink, hi] = THEMES[i]!; return { bg, ink, hi, line: isDark(i) ? '#FF6B84' : '#E0304F', size: S.set.size, font: S.set.font, bold: S.set.bold, align: S.set.align, lead: LEADS[S.set.lead] ?? 1.55, margin: S.set.margin, para: S.set.para, hyphens: S.set.hyphens, spacing: S.set.spacing, opening: S.set.openings ? openingArt() : '' } }
/** A chapter's window seen from the street, lit, with your charm inside. */
const openingArt = () => {
  const wall = T().b[cur()?.color ?? 0]!
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 96"><path d="M0 0h120v96H0z" fill="${wall}"/><path d="M0 0h120v6H0z" fill="#fff" opacity=".22"/><path d="M8 18h26v28H8zM8 58h26v28H8zM86 18h26v28H86zM86 58h26v28H86z" fill="#fff" opacity=".16"/><path d="M42 18h36v68H42z" fill="#FFE79A"/><path d="M38 86h44v5H38z" fill="#fff" opacity=".4"/><g transform="translate(43.5 54) scale(.68)">${artOf(S.set.charm, S.set.looks[S.set.charm]).map(([d, f]) => `<path d="${d}" fill="${f}"/>`).join('')}</g></svg>`).replace(/'/g, '%27')
}
let wanted = { at: 0, moment: '', then: '' as '' | 'speak' | 'write' | 'find', show: null as Span | null }, sat = 0, strayed = 0
export function openBook(id: string, at?: number, moment = '', then: '' | 'speak' | 'write' | 'find' = '', show: Span | null = null) {
  const b = bookOf(id); if (!b) return
  if (b.gone) return say(`Add ${b.title} again to open its pages. Your notes are still here.`)
  sat = 0; strayed = 0; S.set.ask = ''; S.set.open = id
  if (b.openedAt && Date.now() - b.openedAt > 30 * 864e5) S.set.returned = true
  litBefore = lit(b).filter(Boolean).length
  seat(id); update(id, { openedAt: Date.now(), status: b.status === 'want' ? 'reading' : b.status, startedAt: b.startedAt ?? Date.now() })
  wanted = { at: at ?? b.pos, moment, then, show }; active = mark = Date.now()
  set({ toast: '', visit: S.visit + 1, book: id, sel: id, tab: 'reader', panel: 'quiet', page: null, pick: null, win: null, back: at !== undefined && at !== b.pos && b.pos > b.start ? b.pos : null, all: false, finding: false, charms: false, dress: '', justLit: null }); bars(); void save()
}
/** `from` is the page being taken away, which may already have been replaced. */
export async function mountReader(el: HTMLElement | null, from: HTMLElement | null = null) {
  if (el === host || (!el && from !== host)) return
  host = el; reader?.close(); reader = null; if (!el) return
  const b = cur(), r = (reader = new Reader(el, { page: onPage, tap: onTap, drag: pull, swipe: (d) => { if (S.panel === 'quiet') void turn(d) }, hold: (s, word) => { if (['quiet', 'controls', 'pick', 'moment'].includes(S.panel)) { buzz(); stopSound(); reader?.setPick(s); set({ panel: 'pick', pick: s, word }) } }, sentence: stretch, moment: tapNote, link: (o) => jump(o), web: (u) => { if (confirm(`This link opens the web:\n${u}`)) window.open(u, '_blank') } }))
  try {
    await r.open(await bookFile(b, true), b, look(), onPaper(b.id), wanted.at)
    if (wanted.moment && reader === r) { const m = wanted.moment; wanted.moment = ''; showMoment(m) }
    if (wanted.then && reader === r) { const t = wanted.then; wanted.then = ''; if (t === 'speak') void record(); else if (t === 'find') { set({ panel: 'search', editing: true }); void searchBook(S.look) } else set({ panel: 'write', text: '', editing: true }) }
    if (wanted.show && reader === r) { r.setPick(wanted.show); wanted.show = null }
    awake()
  } catch (e) { if (reader === r) { leave(); unopened(b, e) } }
}
function onPage(p: Page) {
  if (putBack) return
  const old = S.page, b = cur(); if (!b) return
  // While the charm is being pulled the pages only pass by
  if (S.scrub !== null || seeking) { pageAt = Date.now(); return set({ page: p }) }
  const read = p.turned && !!old && p.start > old.start && Date.now() - pageAt > 1200
  if (read) update(b.id, { spans: addSpan(b.spans, [old.start, p.start]) })
  if (!old || p.start !== old.start) pageAt = Date.now()
  // After a jump your own place is kept until you choose to read on from here, or have clearly done so
  if (S.back !== null) { if (read) strayed++; if (strayed >= 8 || (S.back >= p.start && S.back < p.end)) S.back = null }
  if (S.back === null) { strayed = 0; update(b.id, { pos: p.start, far: Math.max(bookOf(b.id)!.far, p.start) }) }
  set({ page: p }); void save(); together.turned(b, p, S.back === null)
  if (!S.set.comics && reader?.isPicture([p.start, 0])) { S.set.comics = true; say(TOUCH ? 'Double-tap a panel to go panel by panel. Tap a speech bubble to enlarge it. Hold anywhere to leave a note.' : 'Double-click a panel to go panel by panel. Click a speech bubble to enlarge it. Hold the button down anywhere to leave a note.', 9000) }
}
/** Whether the page showing is a picture, and whether it's being read panel by panel. */
export const comicPage = () => !!S.page && !!reader?.isPicture([S.page.start, 0])
export const closer = (by: number, x: number, y: number) => reader?.closer(by, x, y)
export const panelByPanel = () => { const on = reader?.guided; hush(); if (on) reader!.stopGuide(); else if (!reader?.startGuide()) say(`No separate panels on this page. ${TOUCH ? 'Pinch' : 'Pinch, or hold Ctrl and scroll,'} to look closer.`) }
/** Makes the page you jumped to your place in the book. */
export function stay() { const b = cur(), p = S.page; if (!p) return; strayed = 0; update(b.id, { pos: p.start, far: Math.max(b.far, p.start) }); set({ back: null }); together.turned(b, p, true); void save(true) }
// ---- pulling the charm along the bar
let seek: number | null = null, seeking = false
/** The pages follow the charm as fast as they can be drawn. Nothing counts as read, and there's a way back. */
export function scrub(o: number) {
  const b = cur(), p = S.page; if (!reader || !p) return
  if (S.scrub === null) { stopSound(); reader.setPick(null); strayed = 0; set({ panel: 'quiet', pick: null, win: null, back: S.back ?? p.start }) }
  active = Date.now(); seek = Math.round(Math.max(0, Math.min(b.chars - 1, o))); set({ scrub: seek }); if (!seeking) void follow()
}
async function follow() {
  seeking = true
  try { while (seek !== null && reader) { const r = reader, o: number = seek; seek = null; if (r.busy) await settled(r); if (reader === r) await r.goTo(o); await new Promise((ok) => setTimeout(ok, 16)) } } catch (e) { console.error(e) } finally { seeking = false }
  if (S.scrub === null) landed()
}
export function scrubbed() { set({ scrub: null }); if (!seeking) landed() }
/** Let go at the place you came from: there's nothing to go back to. */
function landed() { const p = S.page; if (p && S.back !== null && S.back >= p.start && S.back < p.end) set({ back: null }) }
/** A place in the book, as you like to see it: a percentage or a page. */
export const placeText = (o: number) => (S.set.pages && reader ? `page ${reader.pageOf(o).toLocaleString('en')}` : `${pct(cur(), o)}%`)
export const hereText = () => { const p = S.page; return S.set.pages && p ? `${p.to > p.no ? `Pages ${p.no.toLocaleString('en')}–${p.to.toLocaleString('en')}` : `Page ${p.no.toLocaleString('en')}`} of ${p.of.toLocaleString('en')}` : `${pct(cur(), p?.start ?? cur().pos)}%` }
export const flipPages = () => { S.set.pages = !S.set.pages; redraw(); void save() }
// ---- turning a page
// The page folds over like paper. A picture of the page is cut at the fold, and its blank back lies over the rest.
// `q` is how far the fold has come: 0 is a flat page, 1 is a page turned all the way.
interface Fold { held: boolean; skip(): void }
let fold: Fold | null = null, putBack = false
const part = (name: string) => `::view-transition-${name}`
const pct100 = (n: number) => `${(n * 100).toFixed(3)}% 0`
function foldTo(from: number, to: number, ms: number, easing: string): Animation[] {
  const at = Array.from({ length: 13 }, (_, i) => from + ((to - from) * i) / 12), root = document.documentElement
  const run = (name: string, f: (q: number) => Keyframe) => root.animate(at.map(f), { pseudoElement: part(name), duration: ms, easing, fill: 'both' })
  return [
    run('group(page)', (q) => ({ translate: pct100(-q) })), run(root.dataset.turn === '1' ? 'old(page)' : 'new(page)', (q) => ({ translate: pct100(q) })),
    run('group(back)', (q) => ({ translate: pct100(-q) })), run('new(back)', (q) => ({ translate: pct100(1 - q) })),
    run('group(crease)', (q) => ({ translate: pct100(-q), opacity: Math.min(1, q * 9, (1.04 - q) * 9) })),
  ]
}
const canTurn = (dir: 1 | -1) => !!reader && !reader.busy && !fold?.held && !(dir > 0 ? S.page?.last : reader.atStart)
/** Starts a fold. With a finger down it follows the finger until `end`; otherwise it plays through. */
function startFold(dir: 1 | -1, held: boolean): (Drag & { done: Promise<void> }) | null {
  const doc = document as any, r = reader!
  if (S.set.turn !== 'fold' || !doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  fold?.skip()
  const root = document.documentElement, b = cur(), was = { pos: b.pos, far: b.far, strayed, spans: b.spans, page: S.page, back: S.back, at: pageAt }, home = dir > 0 ? 0 : 1, away = 1 - home
  root.dataset.turn = String(dir); root.toggleAttribute('data-leaf', dir > 0)
  const t = doc.startViewTransition(async () => { await r.turn(dir); root.toggleAttribute('data-leaf', dir < 0) })
  const me: Fold = { held, skip: () => t.skipTransition() }; fold = me
  let q = home, aim = home, let_go: boolean | null = held ? null : true, parts: Animation[] = [], over = false
  const finish = () => { if (over) return; over = true; if (fold === me) { fold = null; delete root.dataset.turn; root.removeAttribute('data-leaf') } }
  const play = (to: number) => { const left = Math.abs(to - q), old = parts; parts = foldTo(q, to, held ? 120 + 200 * left : 380, held ? 'cubic-bezier(.2,.6,.3,1)' : 'cubic-bezier(.45,.05,.2,1)'); old.forEach((a) => a.cancel()); void Promise.all(parts.map((a) => a.finished)).then(() => t.skipTransition(), () => {}) }
  t.ready.then(() => {
    if (over) return
    if (!held) return play(away)
    parts = foldTo(0, 1, 1000, 'linear'); parts.forEach((a) => a.pause())
    const step = () => {
      if (over) return
      if (let_go) { me.held = false; return play(away) }
      if (let_go === false) aim = home
      q += (aim - q) * 0.38; if (Math.abs(aim - q) < 0.004) q = aim
      parts.forEach((a) => { a.currentTime = Math.min(999, q * 1000) })
      if (let_go === false && q === home) return void undo()
      requestAnimationFrame(step)
    }
    step()
  }).catch(() => { if (let_go === false) void undo() })
  // Let go too early: the page falls back, and nothing counts as read
  const undo = async () => {
    putBack = true
    try { while (r.busy) await new Promise((ok) => setTimeout(ok, 16)); if (reader === r) { await r.turn(dir > 0 ? -1 : 1); update(b.id, { pos: was.pos, far: was.far, spans: was.spans }); strayed = was.strayed; pageAt = was.at; set({ page: was.page, back: was.back }); void save() } } finally { putBack = false; me.held = false; t.skipTransition() }
  }
  const done = t.finished.catch(() => {}).then(finish)
  return { done, move: (x) => { if (let_go === null) aim = Math.max(0, Math.min(1, (1 - x) / 2)) }, end: (go) => { if (let_go === null) let_go = go } }
}
export async function turn(dir: 1 | -1) {
  if (!reader || fold?.held) return
  active = Date.now()
  // A tap while the next chapter is still loading is remembered, not lost
  if (reader.busy) { const late = !queued; queued = dir; if (late) void catchUp(reader); return }
  if (S.panel === 'quiet' && reader.step(dir)) return
  reader.setPick(null)
  if (dir > 0 && S.page?.last) { if (cur().status !== 'finished') return finishBook(); say('This is the last page.'); return }
  if (S.pick) { reader.setPick(null); set({ pick: null, panel: 'quiet' }) }
  const f = canTurn(dir) ? startFold(dir, false) : null
  await (f ? f.done : reader.turn(dir, S.set.turn === 'slide' && !matchMedia('(prefers-reduced-motion: reduce)').matches))
}
let queued: 0 | 1 | -1 = 0
const settled = async (r: Reader) => { await new Promise((ok) => setTimeout(ok, 30)); while (r.busy) await new Promise((ok) => setTimeout(ok, 16)) }
/** Turns the page that was asked for while the last one was still moving. */
async function catchUp(r: Reader) { while (r.busy) await new Promise((ok) => setTimeout(ok, 16)); const d = queued; queued = 0; if (d && reader === r) void turn(d) }
function pull(dir: 1 | -1): Drag | null { active = Date.now(); reader?.setPick(null); return S.panel === 'quiet' && canTurn(dir) ? (S.set.turn === 'slide' ? reader!.slide(dir) : startFold(dir, true)) : null }
function onTap(x: number, w: number) {
  if (S.panel !== 'quiet') return hush()
  // A finger needs more room at the edges than a mouse
  const big = desk(), edge = big ? (TOUCH ? 0.2 : 0.1) : 0.24
  if (x > w * (1 - edge - (big ? 0 : 0.04))) void turn(1); else if (x < w * edge) void turn(-1); else if (!big) set({ panel: 'controls', win: null }); else if (S.full) dispatchEvent(new CustomEvent('stir', { detail: 'tap' }))
}
/** Tapping a note opens it, and tapping it again closes it. A long passage can fill the page, so there may be nowhere else to tap. */
function tapNote(id: string, words = false) {
  const n = anyNote(id), a = n ? offsetOf(n) : 0, p = S.pick
  if (S.panel === 'moment' && (S.m === id || (words && n && p && a < p[1] && a + n.end - n.start > p[0]))) hush(); else showMoment(id)
}
/** While choosing, tapping another sentence stretches the choice to it. */
function stretch(s: Span) {
  if (S.panel !== 'pick' || !S.pick) return false
  if (reader?.isPicture(s)) { reader.setPick(s); set({ pick: s }); return true }
  const p: Span = [Math.min(S.pick[0], s[0]), Math.max(S.pick[1], s[1])], same = p[0] === S.pick[0] && p[1] === S.pick[1]
  const next = same ? s : p; reader?.setPick(next); set({ pick: next }); return true
}
export const hush = () => { stopSound(); reader?.setPick(null); set({ panel: 'quiet', pick: null, win: null, text: '', fixing: '', replying: '', editing: false, asked: '' }) }
// ---- finding words, marking pages, looking things up
let hunt = 0
export async function searchBook(look: string) {
  const mine = ++hunt; set({ look, found: [], hit: -1, looking: squash(look).length > 1 })
  await new Promise((ok) => setTimeout(ok, 220)); if (mine !== hunt || !S.looking) return
  await reader?.search(look, () => mine === hunt && S.panel === 'search', (f) => set({ found: [...S.found, ...f] }))
  if (mine === hunt) set({ looking: false })
}
/** With room beside the page the list stays open, so you can go through the places one by one. */
export function showFound(f: Found) { set({ editing: false }); jump(f.at, [f.at, f.at + f.length]); if (desk()) set({ panel: 'search', hit: f.at }) }
export const marked = () => { const b = cur(), p = S.page; return p ? (b.marks ?? []).filter((m) => m.at >= p.start && m.at < p.end) : [] }
export function toggleMark() {
  const b = cur(), p = S.page, on = marked(); if (!p || !reader) return
  const text = squash(reader.passage(reader.firstSentence())?.quote ?? '').slice(0, 140)
  update(b.id, { marks: on.length ? b.marks!.filter((m) => !on.includes(m)) : [...(b.marks ?? []), { at: p.start, text, made: Date.now() }].sort((x, y) => x.at - y.at) }); together.marksChanged(b.id); buzz(); redraw(); void save(true)
}
export const lookUp = async () => {
  const w = S.word; if (!w) return
  try { if (isIOS) return void (await define(w)); const m = await meaning(w); if (S.word !== w || S.panel !== 'pick') return; if (m) return set({ panel: 'define', meaning: m }) } catch (e) { console.warn(e) }
  say(`No entry for “${w}”.`)
}
export async function copyPick() {
  const t = quoteAt(S.pick), b = cur(); if (!t) return
  try { await navigator.clipboard.writeText(`“${t}”\n${[b.title, b.author].filter(Boolean).join(', ')}`); hush(); say('Copied.') } catch (e) { console.warn(e); say('That couldn’t be copied.') }
}
export function highlight() {
  const p = passageNow(); if (!p || p.spot) return
  keepNew({ id: crypto.randomUUID(), book: S.book, ...p, kind: 'mark', text: '', state: 'done', at: Date.now(), relived: 0 }); notesOn(); buzz(); hush(); void save(true)
}
/** Every new note goes through here, so it's shared if it should be. */
const keepNew = (m: Moment) => { const t = together.tag(m); S.moments = [...S.moments, t]; together.changed(t); return t }
const notesOn = () => { S.set.notes = true; reader?.setMoments(onPaper(S.book)) }
export const setNotes = (on: boolean) => { S.set.notes = on; reader?.setMoments(onPaper(S.book)); redraw(); void save() }
export function jump(o: number, show: Span | null = null) {
  const b = cur(), from = S.back ?? S.page?.start ?? b.pos
  strayed = 0; stopSound(); reader?.setPick(null); set({ panel: 'quiet', pick: null, win: null, back: from === o ? null : from })
  void reader?.goTo(o).then(() => { if (show) reader?.setPick(show) })
}
export const goWindow = (w: number) => { const b = cur(); jump(Math.max(b.start, windowStart(w, b.chars, count(b)))) }
export const goBack = () => { const o = S.back; if (o === null) return; set({ back: null, panel: 'quiet' }); update(S.book, { pos: o }); void reader?.goTo(o) }
export function leave(to: State['tab'] = 'library') {
  credit(); stopSound(); void stayAwake(false).catch(() => {}); S.set.open = ''
  const b = cur()
  if (b && S.set.prompt && b.status !== 'finished' && sat > ASK_AFTER && !(S.moments.some((m) => m.book === b.id && Date.now() - m.at < sat))) S.set.ask = b.id; else S.set.ask = ''
  if (b) { const n = lit(b).filter(Boolean).length - litBefore; if (n > 0) { S.justLit = { id: b.id, from: litBefore }; say(n === 1 ? `A new window is lit in ${b.title}.` : `${n} new windows are lit in ${b.title}.`) } }
  set({ tab: to, panel: 'quiet', page: null, pick: null, back: null, all: false }); if (b) { const r = together.roomOf(b.id); if (r) together.tellPlace(r, true) } bars(); celebrate(); void save(true)
}
export function setLook(x: Partial<Settings>) { S.set = { ...S.set, ...x }; redraw(); reader?.setLook(look()); bars(); void save() }
/** After this much reading, the street asks if you have a thought to keep. */
const ASK_AFTER = 4 * 60000
function credit() {
  const now = Date.now(), ms = Math.min(now - mark, 20000); mark = now
  if (S.tab === 'reader' && cur() && now - active < 180000 && ms > 1000) { S.sessions = addTime(S.sessions, S.book, now, ms); sat += ms; if (S.set.prompt && sat > ASK_AFTER) S.set.ask = S.book }
}
function tick() { if (document.hidden) { mark = Date.now(); return } credit(); if (S.tab === 'reader') { awake(); void save() } }
/** The screen stays on while you read, and may sleep after five quiet minutes. */
const awake = () => { if (!S.recWhy) void stayAwake(S.tab === 'reader' && Date.now() - active < 300000).catch(() => {}) }
export function celebrate() {
  if (S.tab === 'reader') return // never over the page; leaving the book checks again
  const p = charmState(), fresh = CHARMS.filter((c) => p[c.id]![0] >= p[c.id]![1] && !S.set.seen.includes(c.id)); if (!fresh.length) return
  S.set.seen = [...S.set.seen, ...fresh.map((c) => c.id)]; void save()
  news = `You unlocked the ${fresh[0]!.name.toLowerCase()}. Tap your charm to see it.`; tellNews()
}
/** A new charm is told on the street, where the charm is. Anywhere else the news waits. */
let news = ''
const tellNews = () => { if (news) setTimeout(() => { if (!news || S.tab !== 'library' || S.sheet || S.dress || S.inviting || S.joining) return; if (S.toast) return tellNews(); say(news); news = '' }, S.toast ? 3500 : 0) }
export function finishBook() {
  S.set.ask = ''; S.set.open = ''; void stayAwake(false).catch(() => {})
  const b = cur(); credit(); stopSound()
  const p = S.page; update(b.id, { status: 'finished', finishedAt: Date.now(), pos: b.start, far: b.chars, spans: p ? addSpan(b.spans, [p.start, b.chars]) : b.spans }); together.finished(b.id)
  set({ tab: 'finish', panel: 'quiet', pick: null, back: null, ri: 0 }); bars(); celebrate(); void save(true)
}

// ---- moments
const passageNow = () => { if (!reader) return null; const s = S.pick ?? reader.firstSentence(); return reader.passage(s) }
/** Whether the choice, or the open moment, is a place on a picture. */
export const onPicture = () => !!S.pick && !!reader?.isPicture(S.pick)
export const quoteAt = (s: Span | null) => squash((s && reader?.passage(s)?.quote) || moment()?.quote || '')
export async function record() {
  const p = passageNow(); if (!p) return
  await begin({ id: crypto.randomUUID(), book: S.book, passage: p }, 'page')
}
const spotOf = ({ section, start, end, quote, before, after, spot }: Moment): Draft['passage'] => ({ section, start, end, quote, before, after, ...(spot && { spot }) })
/** Answers a note where it was left, whoever wrote it. */
export function reply(m: Moment, how: 'speak' | 'write') {
  if (how === 'speak') return void begin({ id: crypto.randomUUID(), book: m.book, passage: spotOf(m), re: m.id }, 'page')
  stopSound(); set({ panel: 'write', text: '', fixing: '', replying: m.id, editing: true })
}
/** Answers the question everyone in a room is asked. It belongs to the book, not to a page. */
const askSpot = (b: Book, quote: string): Draft['passage'] => ({ section: Math.max(0, b.sections.findIndex((n) => n > 0)), start: 0, end: 1, quote, before: '', after: '' })
export const answerAll = (b: Book, ask: number, q: string) => begin({ id: crypto.randomUUID(), book: b.id, passage: askSpot(b, q), ask }, 'ask')
export function writeAll(b: Book, ask: number, q: string) { const t = S.text.trim(); if (!t) return; keepNew({ id: crypto.randomUUID(), book: b.id, ...askSpot(b, q), kind: 'text', text: t, state: 'done', at: Date.now(), relived: 0, ask }); set({ text: '', editing: false, sheet: 'ask' }); celebrate(); void save(true) }
export async function recordWords() {
  const b = bookOf(S.book)!, last = b.sections.findLastIndex((n) => n > 0), base = baseOf(b, last), end = Math.max(1, Math.min(b.sections[last]!, b.chars - base))
  await begin({ id: crypto.randomUUID(), book: b.id, passage: { section: last, start: end - 1, end, quote: '', before: '', after: '' }, last: true }, 'words')
}
async function begin(d: Draft, why: 'page' | 'words' | 'ask') {
  stopSound(); S.levels = []
  try { await voice.start(d.id) } catch (e) { console.error(e); S.asked = ''; return say(isPhone ? 'The microphone is off for this app. You can turn it on in Settings.' : 'The microphone is off for Storeys. Allow it, then try again.') }
  S.draft = d; set({ secs: 0, recWhy: why, panel: why === 'page' ? 'rec' : S.panel }); void save(true)
}
export const discard = async () => { await voice.cancel().catch(() => {}); S.draft = null; set({ recWhy: '', levels: [] }); hush(); void save(true) }
const squeeze = (l: number[], n = 44) => { const max = Math.max(0.05, ...l); return Array.from({ length: n }, (_, i) => { const a = l.slice(Math.floor((i * l.length) / n), Math.max(Math.floor((i * l.length) / n) + 1, Math.floor(((i + 1) * l.length) / n))); return Math.round(100 * Math.max(0.06, (a.length ? Math.max(...a) : 0) / max)) / 100 }) }
export const keep = async () => { try { await keepVoice(await voice.stop(), false) } catch (e) { console.error(e); say('That recording couldn’t be saved.') } }
async function keepVoice(x: { id: string; seconds: number }, cutShort: boolean) {
  const d = S.draft, why = S.recWhy; if (!d || d.id !== x.id) return
  const m = keepNew({ id: d.id, book: d.book, ...d.passage, kind: 'voice', text: '', state: 'waiting', seconds: x.seconds, levels: squeeze(S.levels), at: Date.now(), relived: 0, ...(d.re && { re: d.re }), ...(d.ask !== undefined && { ask: d.ask }), ...(d.last && { last: true }) }); S.draft = null; S.recWhy = ''; S.levels = []; S.asked = ''
  await save(true); void transcribe(m.id)
  if (S.tab === 'reader') { notesOn(); if (why === 'page') showMoment(m.id, true) } else if (why === 'words') home(); else if (why === 'ask') set({ sheet: 'ask' })
  if (cutShort) say('Your recording stopped, and what you said is saved.')
  else celebrate()
}
/** Changes the words of a note, for when the phone heard them wrong, or adds words to a highlight. */
export const fix = (m: Moment) => { stopSound(); set({ panel: 'write', fixing: m.id, text: m.text, editing: true }) }
export function keepText() {
  if (S.fixing) { const id = S.fixing, t = S.text.trim(), m = S.moments.find((x) => x.id === id); if (!t || !m) return; patch(id, { text: t, state: 'done', kind: m.kind === 'mark' ? 'text' : m.kind }); together.changed(m); notesOn(); set({ fixing: '', text: '', editing: false }); showMoment(id, true); return void save(true) }
  const t = S.text.trim(), to = S.replying ? anyNote(S.replying) : undefined, p = to ? spotOf(to) : passageNow(); if (!t || !p) return
  const m = keepNew({ id: crypto.randomUUID(), book: S.book, ...p, kind: 'text', text: t, state: 'done', at: Date.now(), relived: 0, ...(to && { re: to.id }) })
  notesOn(); set({ text: '', editing: false, asked: '', replying: '' }); showMoment(m.id, true); celebrate(); void save(true)
}
const patch = (id: string, x: Partial<Moment>) => { S.moments = S.moments.map((m) => (m.id === id ? { ...m, ...x } : m)); redraw() }
async function transcribe(id: string) {
  const m = S.moments.find((x) => x.id === id), b = m && bookOf(m.book); if (!m || !b) return
  patch(id, { state: 'waiting' })
  if (await speechToFetch()) say('Getting ready to write down what you say. This happens once and can take a few minutes. Your recording is already saved.', 9000)
  // Names from the passage help the phone hear them correctly
  const names = [...new Set<string>([...(m.quote.match(/(?<=[\p{Ll},;’'] )\p{Lu}[\p{L}’'-]+/gu) ?? []), b.title, ...b.author.split(' '), ...(S.book === b.id && reader ? reader.names() : [])].filter(Boolean))].slice(0, 90)
  try { const t = squash(await voice.transcribe(id, names)); patch(id, { text: t, state: t ? 'done' : 'failed' }) } catch (e) { console.warn('transcribe', e); patch(id, { state: 'failed' }) }
  together.changed(m)
  void save()
}
export const pictureOf = async (m: Moment) => { try { return await pictureAt(await bookFile(bookOf(m.book)!), m.section, m.start) } catch (e) { console.warn(e); return null } }
export const retry = (id: string) => void transcribe(id)
async function recover() {
  for (const x of await voice.recover().catch(() => [])) if (!anyNote(x.id)) {
    if (S.draft?.id === x.id && bookOf(S.draft.book)) { S.recWhy = ''; await keepVoice(x, false); say('A recording from last time was saved to its page.') }
  }
  if (S.draft) { S.draft = null; void save() }
  for (const m of S.moments) if (m.kind === 'voice' && m.state === 'waiting') await transcribe(m.id)
}
/** A note by its id, the reader's own or one somebody shared. */
export const anyNote = (id: string): Moment | undefined => S.moments.find((m) => m.id === id) ?? together.theirNote(id)
export const moment = () => anyNote(S.m)
export function showMoment(id: string, fresh = false) {
  const m = anyNote(id); if (!m) return
  const by = 'by' in m ? (m as Theirs) : null, r = by && together.roomBy(by); if (by) by.open ??= Date.now()
  stopSound(); const a = offsetOf(m), s: Span = [a, a + m.end - m.start]
  const go = () => { const at = by?.rough ? reader?.near(m) ?? s : s; reader?.setPick(m.quote ? at : null, r ? together.tintOf(r, by!.by).pen : true); set({ m: id, pick: at, panel: 'moment', win: null, more: false }) }
  if (!by && !fresh && Date.now() - m.at > 864e5) patch(id, { relived: m.relived + 1 })
  // A sentence that began on the page before is already in view
  if (S.page && (Math.max(s[1], a + 1) <= S.page.start || a >= S.page.end)) { if (S.back === null) { S.back = S.page.start; strayed = 0 } void reader?.goTo(a).then(go) } else go()
}
export const visit = (id: string) => { const m = anyNote(id); if (m) openBook(m.book, offsetOf(m), id) }
export function removeMoment(id: string) {
  const m = S.moments.find((x) => x.id === id); if (!m || !confirm(m.room && together.roomBy(m) ? 'Delete this moment? It goes from everyone’s copy, with its recording.' : 'Delete this moment? Its recording goes too.')) return
  S.moments = S.moments.filter((x) => x.id !== id); together.changed(m); hush(); refresh(); void save(true).then(() => (m.kind === 'voice' ? store.delFile(audioName(id)) : undefined))
}
export const dropAudio = (id: string) => void store.delFile(audioName(id)).catch(console.warn)
/** Takes a note away without asking, because it was already deleted on another device. */
export function removeQuietly(id: string) { const m = S.moments.find((x) => x.id === id); if (!m) return; S.moments = S.moments.filter((x) => x.id !== id); if (S.m === id && S.panel === 'moment') hush(); refresh(); if (m.kind === 'voice') dropAudio(id) }
let sound: HTMLAudioElement | null = null, soundOf = ''
/** The recording that is playing or paused. */
export const heard = () => soundOf
export function stopSound() { if (sound) { sound.pause(); URL.revokeObjectURL(sound.src); sound = null } soundOf = ''; S.playing = false; S.prog = 0 }
export async function play(id: string) {
  if (sound && soundOf === id) { if (sound.paused) { void sound.play(); set({ playing: true }) } else { sound.pause(); set({ playing: false }) } return }
  stopSound(); soundOf = id
  const a = (sound = new Audio()), m = anyNote(id)
  try {
    const src = URL.createObjectURL(await recording(id)); if (sound !== a) return URL.revokeObjectURL(src)
    a.src = src; a.onended = () => { if (sound === a) { stopSound(); redraw() } }
    const step = () => { if (sound !== a) return; if (!a.paused) set({ prog: a.currentTime / (m?.seconds || a.duration || 1) }); requestAnimationFrame(step) }
    await a.play(); set({ playing: true }); step()
  } catch (e) { console.error(e); if (sound === a) { stopSound(); redraw(); say('This recording couldn’t be played.') } }
}

// ---- searching the whole library
let dive = 0
export const openSearch = () => { stopSound(); set({ finding: true, find: '', inside: [], diving: false, row: 0 }); bars() }
export const closeSearch = () => { dive++; set({ finding: false, inside: [], diving: false }); bars() }
/** Books and notes answer at once. After a short pause it also looks through the pages of every book, the latest first. */
export async function searchAll(find: string) {
  const mine = ++dive, q = squash(find); let shut = 0; set({ find, inside: [], shut, diving: q.length > 2, row: 0 }); if (q.length < 3) return
  await new Promise((ok) => setTimeout(ok, 320)); const go = () => mine === dive && S.finding
  for (const b of [...shelf()].sort((x, y) => lastUsed(y) - lastUsed(x))) {
    if (!go()) return
    try { const found = await findIn(b, () => bookFile(b), q, go, 100); if (found.length && go()) set({ inside: [...S.inside, { book: b.id, found }] }) } catch (e) { if (e instanceof LinkError && e.why === 'ask') shut++; else console.warn(e) }
  }
  if (go()) set({ diving: false, shut })
}
// ---- how to use it
/** Without a floor: the whole building on a phone, the ground floor where both fit. */
export const openGuide = (at?: number) => { stopSound(); const i = at ?? (desk() && S.W >= 860 ? 0 : -1); set({ guide: i, floors: i < 0 || S.floors.includes(i) ? S.floors : [...S.floors, i] }); bars() }
export const closeGuide = () => { set({ guide: null }); bars() }
/** Opens a book with its own search already filled in. */
export const searchInside = (id: string) => { S.look = squash(S.find); S.tabList = 0; openBook(id, undefined, '', 'find') }
// ---- full screen
/** Inside the app on a tablet, the clock goes away and the buttons fade. A phone has no room for buttons to fade. */
export const canFull = isPhone ? DEVICE !== 'phone' : !!document.fullscreenEnabled
export const fullScreen = () => {
  if (isPhone) { const full = !S.full; void SystemBars[full ? 'hide' : 'show']().catch(console.warn); set({ full }); dispatchEvent(new Event('stir')); return }
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch((e) => { console.warn(e); say('Full screen isn’t available here.') })
}
// ---- something to think about, while there are few notes on the street
const today = () => pickOf(dayKey(Date.now()))
/** A question about a book. It stays the same all day, unless another one is asked for. */
export const question = (b: Book) => { const q = QUESTIONS[b.status]; return q[(pickOf(b.id) + today() + S.others) % q.length]!.replace('{t}', b.title === 'Untitled' ? 'this book' : b.title).replace('{a}', b.author || 'the author') }
export const answer = (b: Book, how: 'speak' | 'write') => { const q = question(b); openBook(b.id, undefined, '', how); S.asked = q }
let lining = ''
/** Chooses a line from the pages already read, or from a free classic when there are none. */
export async function findLine(next = false) {
  if (next) S.lines++
  const read = [...shelf()].sort((a, b) => lastUsed(b) - lastUsed(a)).filter((b) => b.far - b.start > 4000).slice(0, 5), n = today() + S.lines, key = `${n},${read.map((b) => b.id).join()}`; if (key === lining) return; lining = key
  for (let i = 0; i < read.length; i++) {
    const b = read[(n + i) % read.length]!
    try { const l = await lineIn(b, () => bookFile(b), Math.floor(n / read.length)); if (lining !== key) return; if (l && l.text !== S.line?.text) return set({ line: { ...l, book: b.id, classic: -1 } }) } catch (e) { console.warn(e) }
  }
  const [classic, text] = LINES[n % LINES.length]!; set({ line: { text, book: '', classic, at: 0, length: 0 } })
}
/** Opens the page a line is on. A free classic that isn't on the shelf is added first. */
export async function openLine(l: Line) {
  if (l.book) return openBook(l.book, l.at, '', '', [l.at, l.at + l.length])
  const c = CLASSICS[l.classic]!, b = shelf().find((x) => x.title === c.title && x.author === c.author); if (!b) return addClassic(c.file, c.title, c.author)
  const [f] = await findIn(b, () => bookFile(b), l.text, () => true, 1).catch(() => []); openBook(b.id, f?.at, '', '', f ? [f.at, f.at + f.length] : null)
}
// ---- getting around
/** Without a book there's no street yet, so the Library is the page for adding one. */
export const go = (tab: State['tab']) => { stopSound(); if (tab === 'together') S.toast = ''; set({ tab: tab === 'library' && !shelf().length ? 'welcome' : tab, all: false, sheet: '', finding: false, charms: false, dress: '', justLit: null, sel: street().some((b) => b.id === S.sel) ? S.sel : latest() }); bars(); tellNews() }
let worn = ''
const wearing = () => JSON.stringify([S.set.charm, S.set.looks[S.set.charm]])
/** Opens the box where a charm gets its colours. */
export const openDress = (id = S.set.charm) => { worn = wearing(); set({ dress: id }); bars() }
/** Friends see the new look once the box is closed. */
export const closeDress = () => { set({ dress: '' }); bars(); if (worn !== wearing()) together.profile(); tellNews() }
/** The Friends page always starts with the people. Nothing chosen in the Library comes along. */
export const goFriends = () => { S.rsel = ''; S.rsel = together.chosen()?.id ?? ''; S.rall = false; S.next = ''; go('together') }
/** One step back. False when there is nowhere left to go. */
export function back(): boolean {
  if (S.busy) return true
  if (S.lost) { set({ lost: null }); return true }
  if (S.recWhy === 'ask') { void keep(); return true }
  if (S.inviting || S.joining || S.sheet) { set(S.inviting ? { inviting: null } : S.joining ? { joining: null } : { sheet: '', editing: false }); return true }
  if (S.guide !== null) { if (S.guide >= 0 && !(desk() && S.W >= 860)) openGuide(-1); else closeGuide(); return true }
  if (S.edit) { closeEdit(); return true }
  if (S.finding) { closeSearch(); return true }
  if (S.dress) { closeDress(); return true }
  if (S.charms) { set({ charms: false }); bars(); return true }
  if (S.tab === 'reader') {
    if (S.panel === 'rec') void keep(); else if (S.panel === 'define') set({ panel: 'pick', meaning: null }); else if (S.panel !== 'quiet') hush(); else if (reader?.guided) reader.stopGuide(); else leave()
    return true
  }
  if (S.tab === 'together' && S.rall) { set({ rall: false }); return true }
  if (S.tab === 'words') { if (S.recWhy) void keep(); else home(); return true }
  if (S.tab === 'replay') { stopSound(); set({ tab: 'words' }); return true }
  if (S.tab === 'finish') { home(); return true }
  if (S.tab === 'choose') { set({ tab: shelf().length ? 'library' : 'welcome' }); return true }
  if (S.tab === 'welcome' || (S.tab === 'library' && !S.all)) return false
  go('library'); return true
}
export const home = () => { S.sel = S.book || S.sel; go('library'); const b = bookOf(S.book); if (b) say(`${b.title} is finished. It stays on your street.`) }
const current = () => reader
export { current as reader }
if (import.meta.env.DEV) Object.assign(window, { S, reader: current, together })
