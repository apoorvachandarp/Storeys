// The rules of the street. No browser or phone code in here, so every rule can be tested.
export type Span = [number, number]
export interface Chapter { label: string; offset: number }
export interface Book {
  id: string; title: string; author: string; words: number; chars: number; sections: number[]; chapters: Chapter[]
  color: number; status: 'want' | 'reading' | 'finished'; addedAt: number; openedAt: number; startedAt?: number; finishedAt?: number
  pos: number; start: number; lang: string; spans: Span[]
  /** The furthest place reached by reading. The windows up to here are lit. */ far: number
  /** Where the reader was before starting afresh with a book club. It comes back when they leave. */ was?: Pick<Book, 'pos' | 'far' | 'spans' | 'status' | 'startedAt' | 'finishedAt'>
  /** Pages marked by hand. */ marks?: { at: number; text: string; made: number }[]
  /** Marks the file a converted book came from. */ print?: string
  /** Taken off the shelf, with its notes and progress kept. */ gone?: boolean
  /** Read from the reader's own file instead of a copy. Its size and date show whether it was changed since. */ link?: { name: string; size: number; at: number }
}
export interface Moment {
  id: string; book: string; section: number; start: number; end: number; quote: string; before: string; after: string
  /** a `mark` is highlighted words without a note */ kind: 'voice' | 'text' | 'mark'; text: string; state: 'waiting' | 'done' | 'failed'; seconds?: number; levels?: number[]; at: number; relived: number
  /** where on a picture the moment is pinned, 0 to 1 across and down */ spot?: Spot
  /** shared with the people in this room. Without it, a note is only for its reader. */ room?: string; /** the note it answers */ re?: string; /** which question for everyone it answers */ ask?: number; /** said at the very end, for whoever finishes too */ last?: boolean
}
/** A page that is a picture stands in the text as a block of blank characters, one for each small part of it.
 * Positions, windows and progress then work the same for pictures and words. */
export const CELL = '\u2800', COLS = 24, ROWS = 36, CELLS = COLS * ROWS, /** reading time of a picture, as words */ PICTURE_WORDS = 200
export interface Spot { x: number; y: number }
export const cellAt = ({ x, y }: Spot) => Math.min(ROWS - 1, Math.max(0, Math.floor(y * ROWS))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(x * COLS)))
/** Whether two copies are the same book. Pictures have no words to compare, so those carry a `print` of their file. */
export const sameBook = (a: Pick<Book, 'chars' | 'words' | 'print'>, b: Pick<Book, 'chars' | 'words' | 'print'>) => a.chars === b.chars && a.words === b.words && (a.print ?? '') === (b.print ?? '')
/** A title the way it reads best on a sign. Files are often named "Title - Author", and the author is shown on its own anyway. */
export function signName(title: string, author: string): string {
  const t = title.trim(), a = author.trim().toLowerCase(), low = t.toLowerCase(); if (!a) return t
  const end = low.endsWith(a) ? t.slice(0, -a.length).match(/^(.*\S)\s*(?:[-–—:|]|\bby)\s*$/i)?.[1] : undefined, start = low.startsWith(a) ? t.slice(a.length).match(/^\s*[-–—:|]\s*(\S.*)$/)?.[1] : undefined
  return end ?? start ?? t
}
export interface Session { book: string; start: number; ms: number }

export const PITCH = 20
/** Always a multiple of six, so every row of windows is full, on the street and in the reading controls. */
export const windowCount = (words: number) => Math.max(12, Math.min(48, Math.round((10 + words / 3000) / 6) * 6))
/** "IV" or "4" on its own says little, so it becomes "Chapter IV". */
export const chapterName = (label: string) => (/^(?=.)(C{0,3}(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})|\d+)\.?$/.test(label.trim()) ? `Chapter ${label.trim().replace(/\.$/, '')}` : label)
export const leftText = (words: number) => { const m = Math.round(words / 238); return m < 1 ? 'Under a minute' : m < 90 ? `${m} min` : `${Math.round(m / 60)} hours` }
export const windowOf = (offset: number, chars: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((n * offset) / Math.max(1, chars))))
export const windowStart = (w: number, chars: number, n: number) => Math.ceil((w * chars) / n)

/** Adds a stretch of read text, joining it to its neighbours. */
export function addSpan(spans: Span[], [a, b]: Span): Span[] {
  if (b <= a) return spans
  const out: Span[] = []
  for (const [x, y] of spans) {
    if (y < a - 2 || x > b + 2) out.push([x, y])
    else { a = Math.min(a, x); b = Math.max(b, y) }
  }
  out.push([a, b])
  return out.sort((p, q) => p[0] - q[0])
}
/** How full of light each window is, 0 to 1. Windows light in order, up to the furthest place read. */
export const windowFill = (far: number, chars: number, n: number): number[] => Array.from({ length: n }, (_, w) => Math.max(0, Math.min(1, (far * n) / Math.max(1, chars) - w + 1e-9)))
export const chapterAt = (chapters: Chapter[], offset: number) => {
  let c = 0
  chapters.forEach((x, i) => { if (x.offset <= offset) c = i })
  return c
}
export const hoursText = (words: number) => { const h = Math.max(1, Math.round(words / 238 / 60)); return `about ${h} hour${h === 1 ? '' : 's'}` }
export const timeText = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` }

const ABBR = /(?:^|[\s(“"‘'])(?:Mr|Mrs|Ms|Dr|St|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt|Messrs|Mme|Mlle|No|Vol|vs|viz|etc|i\.e|e\.g|[A-Z])\.\s*$/
/** Start and end of the sentence around a character. */
export function sentenceAt(text: string, at: number, lang = 'en'): Span {
  let seg: Intl.Segmenter
  try { seg = new Intl.Segmenter(lang || 'en', { granularity: 'sentence' }) } catch { seg = new Intl.Segmenter('en', { granularity: 'sentence' }) }
  // Line endings inside a book file mean nothing, but would be taken as the end of a sentence
  text = text.replace(/[\n\r\t\f\v\u2028\u2029\u0085]/g, ' ')
  const parts: Span[] = []
  for (const { segment, index } of seg.segment(text)) {
    const last = parts[parts.length - 1]
    if (last && ABBR.test(text.slice(last[0], last[1]))) last[1] = index + segment.length
    else parts.push([index, index + segment.length])
  }
  let [a, b] = parts.find(([x, y]) => at >= x && at < y) ?? parts[parts.length - 1] ?? [0, text.length]
  while (a < b && /\s/.test(text[a]!)) a++
  while (b > a && /\s/.test(text[b - 1]!)) b--
  return [a, b]
}
export const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Finds a remembered quote in changed text, using the words around it to choose between repeats. */
export function findQuote(text: string, quote: string, before: string, after: string, near: number): Span | null {
  const map: number[] = []; let flat = ''
  for (let i = 0; i < text.length; i++) {
    const ws = /\s/.test(text[i]!)
    if (ws && (flat === '' || flat.endsWith(' '))) continue
    flat += ws ? ' ' : text[i]; map.push(i)
  }
  const q = squash(quote), pre = squash(before), post = squash(after)
  if (!q) return null
  let best: Span | null = null, score = -Infinity
  for (let i = flat.indexOf(q); i >= 0; i = flat.indexOf(q, i + 1)) {
    let s = 0
    for (let k = 1; k <= pre.length && squash(flat.slice(0, i)).endsWith(pre.slice(-k)); k++) s++
    for (let k = 1; k <= post.length && squash(flat.slice(i + q.length, i + q.length + 80)).startsWith(post.slice(0, k)); k++) s++
    s -= Math.abs(map[i]! - near) / Math.max(1, text.length)
    if (s > score) { score = s; best = [map[i]!, map[i + q.length - 1]! + 1] }
  }
  return best
}

export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
export const skyAt = (t: number) => { const h = new Date(t).getHours(); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 17 ? 1 : h >= 17 && h < 21 ? 2 : 3 }

/** Adds reading time, joining it to the current sitting if the pause was short. */
export function addTime(sessions: Session[], book: string, now: number, ms: number): Session[] {
  const last = sessions[sessions.length - 1]
  if (last && last.book === book && now - ms - (last.start + last.ms) < 5 * 60000 && dayKey(last.start) === dayKey(now))
    return [...sessions.slice(0, -1), { ...last, ms: last.ms + ms }]
  return [...sessions, { book, start: now - ms, ms }]
}

/** Progress towards each charm, as [have, need]. */
export function charmProgress(books: Book[], moments: Moment[], sessions: Session[], returned: boolean, /** books finished with someone */ pairs = 0): Record<string, [number, number]> {
  const lit = books.reduce((s, b) => s + (b.status === 'finished' ? windowCount(b.words) : windowFill(b.far, b.chars, windowCount(b.words)).filter((f) => f >= 1).length), 0)
  const done = books.filter((b) => b.status === 'finished')
  const days = [...new Set(sessions.filter((s) => s.ms >= 60000).map((s) => dayKey(s.start)))].map((k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y!, m! - 1, d!) / 864e5 })
  const per = (b: Book) => sessions.filter((s) => s.book === b.id)
  const hour = Math.max(0, ...books.map((b) => per(b).reduce((s, x) => s + x.ms, 0))) / 36e5
  const week = Math.max(0, ...days.map((d) => days.filter((x) => x >= d && x < d + 7).length))
  const night = sessions.some((s) => { const e = new Date(s.start + s.ms).getHours(); return s.ms >= 60000 && e < 4 })
  return {
    dog: [1, 1], cat: [Math.min(1, books.length), 1], pigeon: [lit, 10], snail: [Math.floor(hour), 1], rabbit: [done.some((b) => per(b).length === 1) ? 1 : 0, 1],
    teapot: [week, 5], owl: [night ? 1 : 0, 1], tortoise: [done.some((b) => b.words > 100000) ? 1 : 0, 1], lantern: [moments.filter((m) => m.kind !== 'mark').length, 12], fox: [done.length, 25],
    hedgehog: [days.length, 100], ghost: [returned ? 1 : 0, 1], robot: [moments.filter((m) => m.relived > 0).length, 10],
    lovebirds: [Math.min(1, pairs), 1],
    balloon: [Math.floor(sessions.reduce((s, x) => s + x.ms, 0) / 36e5), 200], whale: [lit, 1000],
  }
}

export const lastUsed = (b: Book) => Math.max(b.openedAt, b.addedAt)
/** The five books in front, each keeping its place. A book from outside takes the place of the one left alone the longest. */
export function frontRow(order: string[], books: Book[], incoming = ''): string[] {
  const by = new Map(books.map((b) => [b.id, b])), row = [...new Set(order)].filter((id) => by.has(id)).slice(0, 5)
  if (by.has(incoming) && !row.includes(incoming)) {
    if (row.length < 5) row.push(incoming)
    else row[row.reduce((o, id, i) => (lastUsed(by.get(id)!) < lastUsed(by.get(row[o]!)!) ? i : o), 0)] = incoming
  }
  for (const b of [...books].sort((x, y) => lastUsed(y) - lastUsed(x))) if (row.length < 5 && !row.includes(b.id)) row.push(b.id)
  return row
}

/** Gives every book a colour of its own, changing as few as it can. */
export function distinct(row: { id: string; color: number }[], colors = 5): Map<string, number> {
  const out = new Map<string, number>(), used = new Set<number>()
  for (const b of row) if (!used.has(b.color)) { used.add(b.color); out.set(b.id, b.color) }
  for (const b of row) if (!out.has(b.id)) { let c = 0; while (used.has(c) && c < colors - 1) c++; used.add(c); out.set(b.id, c) }
  return out
}

/** Text made easy to compare without changing its length, so positions still fit. */
export const plain = (s: string) => Array.from({ length: s.length }, (_, i) => { const c = s[i]!; if (/\s/.test(c)) return ' '; if (c === '’' || c === '‘') return "'"; if (c === '“' || c === '”') return '"'; const l = c.normalize('NFD')[0]!.toLowerCase(); return l.length === 1 ? l : c }).join('')
export interface Found { at: number; length: number; before: string; hit: string; after: string }
/** Every place some words appear. Line endings and double spaces in the file don't get in the way. */
export function findAll(text: string, words: string, max: number): Found[] {
  const q = plain(squash(words)); if (q.length < 2) return []
  // From the start of a word, so that “pond” finds ponds but not despondent. Languages without spaces are searched anywhere.
  const re = new RegExp((/^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}]/u.test(q) ? '(?<![\\p{L}\\p{N}])' : '') + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' +'), 'gu'), flat = plain(text), out: Found[] = []
  for (let m = re.exec(flat); m && out.length < max; m = re.exec(flat)) {
    const a = m.index, b = a + m[0].length, before = text.slice(Math.max(0, a - 46), a).replace(/\s+/g, ' '), after = text.slice(b, b + 70).replace(/\s+/g, ' ').replace(b + 70 < text.length ? /\s\S*$/ : /$^/, '…')
    out.push({ at: a, length: b - a, before: a > 46 ? before.replace(/^\S*\s/, '') : before, hit: squash(text.slice(a, b)), after })
  }
  return out
}
const DEEP = /\b(li[fv]e[sd]?|living|love[sd]?|hearts?|souls?|dreams?|time|worlds?|truth|never|always|nothing|everything|happ(?:y|iness)|free(?:dom)?|beaut(?:y|iful)|death|remember(?:ed)?|forget|hoped?|fears?|alone|friends?|wonder|wis(?:e|dom)|simpl(?:e|icity)|light|dark(?:ness)?|believed?|minds?|human|nature|learn(?:ed|t)?|courage|silence|strange)\b/gi
/** Sentences that can stand alone, the ones that say the most first. For meeting a line again away from its page. */
export interface Sentence { at: number; length: number; text: string; /** how much it says on its own */ worth: number }
export function linesIn(text: string): Sentence[] {
  const out: Sentence[] = []
  for (const m of text.matchAll(/(?<=[.!?][”"’']?\s+)[“"]?\p{Lu}[^.!?]{38,135}[.!?][”"]?(?=\s)/gu)) {
    const raw = m[0], t = squash(raw), open = (t.match(/[“"]/g) ?? []).length, shut = (t.match(/[”"]/g) ?? []).length
    // Not half of a conversation, a heading that ran into its first sentence, or a sentence cut short by “Mr.”
    if ((/[“”]/.test(t) ? open !== shut : open % 2) || /\d|_|\*|\[|\p{Lu}{4,}/u.test(t) || /\b(Mr|Mrs|Ms|Dr|St|Prof|No|Vol|\p{Lu})\.$/u.test(t) || /\b(Mr|Mrs|Ms|Dr|St|Prof|No|Vol|\p{Lu})\.\s*$/u.test(text.slice(Math.max(0, m.index - 8), m.index)) || /\n\s*\n/.test(raw)) continue
    const deep = new Set((t.toLowerCase().match(DEEP) ?? [])).size
    // “He turned to her” means little without the page around it
    out.push({ at: m.index, length: raw.length, text: t, worth: deep * 2 - (/^[“"]?(He|She|It|They|His|Her|This|That|These|Those|But|And|Then|So|Or|Here|There|Such)\b/.test(t) ? 2 : 0) - (/[?“”]/.test(t) ? 1 : 0) - (/\b(him|her|them|they|he|she|it)\b/.test(t) ? 1 : 0) - (/\b(said|replied|asked|cried|chapter)\b/i.test(t) ? 2 : 0) })
  }
  return out.sort((a, b) => b.worth - a.worth)
}
/** The same number for the same words, to choose something that stays all day. */
export const pickOf = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)!) % 1000003; return h }
/** Names used in a stretch of text, most common first. They help the phone hear names correctly. */
export function namesIn(text: string, max = 60): string[] {
  const n = new Map<string, number>()
  for (const [w] of text.matchAll(/(?<=[\p{Ll},;’'] )\p{Lu}\p{L}{2,}(?:[-’']\p{L}+)?/gu)) { const k = w.replace(/[’']s$/, ''); n.set(k, (n.get(k) ?? 0) + 1) }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w)
}
/** What a recording really is, going by how it begins. Devices make different kinds, and a phone goes by the name of the file, which is always the same. */
export const soundType = (b: Uint8Array) => { const is = (at: number, s: string) => [...s].every((c, i) => b[at + i] === c.charCodeAt(0)); return b[0] === 0x1a && b[1] === 0x45 ? 'audio/webm' : is(0, 'OggS') ? 'audio/ogg' : is(0, 'RIFF') ? 'audio/wav' : 'audio/mp4' }
