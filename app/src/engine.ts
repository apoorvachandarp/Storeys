// The only file that knows about foliate-js. Everything outside talks in character positions
// ("offsets") counted from the start of the book, so another engine could replace it.
import { bubbleAt, panelsOf, type Box, type Pixels } from './panels'
import { BlobReader, BlobWriter, TextWriter, ZipReader, configure } from '@zip.js/zip.js'
// @ts-ignore no types
import { EPUB } from '../vendor/foliate-js/epub.js'
// @ts-ignore no types
import '../vendor/foliate-js/paginator.js'
// @ts-ignore no types
import { Overlayer } from '../vendor/foliate-js/overlayer.js'
import { faceCss, faceOf, family } from './fonts'
import { CELL, CELLS, PICTURE_WORDS, cellAt, findAll, findQuote, linesIn, namesIn, plain, sentenceAt, squash, type Chapter, type Found, type Moment, type Sentence, type Span, type Spot } from './core'

configure({ useWebWorkers: false })
type Any = any

export class BookError extends Error {}
/** A book of pictures, which has to be converted before it can be measured. */
export class PictureBook extends BookError {}

export async function openEpub(file: Blob): Promise<Any> {
  let entries
  try { entries = await new ZipReader(new BlobReader(file)).getEntries() } catch { throw new BookError('That file isn’t an EPUB, or it’s damaged.') }
  const map = new Map(entries.map((e) => [e.filename, e as Any]))
  const loadText = async (n: string) => map.get(n)?.getData(new TextWriter()) ?? null
  const loadBlob = async (n: string, type: string) => map.get(n)?.getData(new BlobWriter(type)) ?? null
  const enc: string | null = await loadText('META-INF/encryption.xml')
  const locks = [...(enc ?? '').matchAll(/EncryptionMethod[^>]*Algorithm\s*=\s*["']([^"']+)/g)].map((m) => m[1])
  if (map.has('META-INF/rights.xml') || locks.some((a) => a !== 'http://www.idpf.org/2008/embedding' && a !== 'http://ns.adobe.com/pdf/enc#RC'))
    throw new BookError('This book has copy protection, so only the shop’s own app can open it.')
  try { return await new EPUB({ loadText, loadBlob, getSize: (n: string) => map.get(n)?.uncompressedSize ?? 0 }).init() }
  catch (e) { console.error(e); throw new BookError('This EPUB is damaged and can’t be opened.') }
}

/** Every piece of text in a page's document, with its position. */
class TextMap {
  nodes: Text[] = []; at: number[] = []; length = 0
  constructor(public doc: Document) {
    const w = doc.createTreeWalker(doc.body ?? doc.documentElement, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) { this.nodes.push(n); this.at.push(this.length); this.length += n.data.length }
  }
  private find(o: number, end: boolean) {
    let lo = 0, hi = this.nodes.length - 1
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (end ? this.at[m]! < o : this.at[m]! <= o) lo = m; else hi = m - 1 }
    return lo
  }
  range(a: number, b: number): Range {
    const r = this.doc.createRange()
    if (!this.nodes.length) { r.selectNodeContents(this.doc.body); return r }
    a = Math.max(0, Math.min(this.length, a)); b = Math.max(a, Math.min(this.length, b))
    const i = this.find(a, false), j = this.find(Math.max(b, 1), true)
    r.setStart(this.nodes[i]!, Math.min(a - this.at[i]!, this.nodes[i]!.data.length)); if (j >= i) r.setEnd(this.nodes[j]!, Math.min(b - this.at[j]!, this.nodes[j]!.data.length))
    return r
  }
  /** Position of any place in the document, counted in characters. */
  offset(node: Node, off: number): number {
    if (node.nodeType === 3) { const i = this.nodes.indexOf(node as Text); if (i >= 0) return this.at[i]! + off }
    const p = this.doc.createRange(); p.setStart(node, off); p.collapse(true)
    let lo = 0, hi = this.nodes.length
    while (lo < hi) { const m = (lo + hi) >> 1; if (p.comparePoint(this.nodes[m]!, 0) < 0) lo = m + 1; else hi = m }
    return lo < this.nodes.length ? this.at[lo]! : this.length
  }
  text(a: number, b: number) { let s = ''; for (let i = this.find(a, false); i < this.nodes.length && this.at[i]! < b; i++) s += this.nodes[i]!.data.slice(Math.max(0, a - this.at[i]!), b - this.at[i]!); return s }
  /** One box per line of text, so underlines never follow a paragraph's empty edges. */
  rects(a: number, b: number): DOMRect[] {
    const out: DOMRect[] = []
    for (let i = this.find(a, false); i < this.nodes.length && this.at[i]! < b; i++) {
      const n = this.nodes[i]!; if (!n.data.trim()) continue
      // A large first letter reaches over two lines, so lines and highlights start after it
      const big = n.parentElement?.closest('.st-first') && this.doc.documentElement.dataset.big && !this.nodes[i - 1]?.parentElement?.closest('.st-first') ? n.data.match(/^\s*["“‘']?\p{L}/u)?.[0].length ?? 0 : 0
      if (b - this.at[i]! <= big) continue
      const r = this.doc.createRange(); r.setStart(n, Math.max(big, a - this.at[i]!)); r.setEnd(n, Math.min(n.data.length, b - this.at[i]!))
      for (const q of r.getClientRects()) if (q.width > 0.5 && q.height > 0) out.push(q)
    }
    return out
  }
}

export interface Measured { title: string; author: string; lang: string; words: number; chars: number; start: number; /** where a new reader begins, past the title pages */ begin: number; sections: number[]; chapters: Chapter[] }
export const name = (x: Any): string => !x ? '' : typeof x === 'string' ? x : Array.isArray(x) ? x.map(name).filter(Boolean).join(', ') : x.name ? name(x.name) : String(Object.values(x)[0] ?? '')

const isDark = (bg: string) => [1, 3, 5].reduce((a, i) => a + parseInt(bg.slice(i, i + 2), 16), 0) < 300

/** Reads through a new book once: its title, length, chapters and where the story starts and ends. */
export async function measure(file: Blob, progress?: (f: number) => void): Promise<Measured> {
  const book = await openEpub(file)
  if (book.rendition?.layout === 'pre-paginated') throw new PictureBook('This book is made of pictures.')
  const toc: { label: string; index: number; anchor: Any }[] = []
  const walk = (items: Any[] | undefined, depth: number) => { for (const t of items ?? []) { try { const r = t.href && book.resolveHref(t.href); if (r && r.index >= 0) toc.push({ label: squash(t.label ?? ''), ...r }) } catch { /* a broken entry */ } if (depth < 1) walk(t.subitems, depth + 1) } }
  walk(book.toc, 0)
  const sections: number[] = [], chapters: Chapter[] = []
  let chars = 0, words = 0, start = 0, end = Infinity, scan = false, pictures = 0
  for (const [i, s] of book.sections.entries()) {
    if (s.linear === 'no') { sections.push(0); continue }
    let doc: Document
    try { doc = await s.createDocument() } catch { sections.push(0); continue }
    const m = new TextMap(doc), text = m.text(0, m.length)
    for (const t of toc) if (t.index === i) { let o = 0; try { const el = t.anchor?.(doc); if (el instanceof Range) o = m.offset(el.startContainer, el.startOffset); else if (el) o = m.offset(el.parentNode, [...el.parentNode.childNodes].indexOf(el)) } catch { /* start of section */ } chapters.push({ label: t.label || `Part ${i + 1}`, offset: chars + o }) }
    // Free classics from Project Gutenberg carry a notice before and a licence after. Neither is part of the story.
    const head = doc.getElementById('pg-header'), foot = doc.getElementById('pg-footer')
    if (head) start = chars + m.offset(head.parentNode!, [...head.parentNode!.childNodes].indexOf(head) + 1)
    if (foot) end = chars + m.offset(foot.parentNode!, [...foot.parentNode!.childNodes].indexOf(foot))
    // The Internet Archive's automatic scans open with a notice of their own
    if (i < 4 && /produced in EPUB format by the Internet Archive/i.test(text)) { scan = true; words = 0; start = chars + m.length }
    else words += (text.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length + (text.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length / 2
    if (text.includes(CELL)) words += (text.split(CELL).length - 1) / CELLS * PICTURE_WORDS
    chars += m.length; sections.push(m.length); pictures += doc.querySelectorAll('img,image').length
    progress?.((i + 1) / book.sections.length)
    if (i % 8 === 7) await new Promise((ok) => setTimeout(ok))
  }
  if (scan && words < 150) throw new BookError('This file only has a few pictures of the book, not its words. Look for another copy, such as one from Project Gutenberg or Standard Ebooks.')
  if (pictures && words < Math.max(1, pictures) * 25 && (pictures > 2 || !words)) throw new PictureBook('This book is made of pictures.')
  if (!chars || !words) throw new BookError('There’s no text in this book to read.')
  const last = Math.min(chars, end)
  // Most good files mark where the story begins. Otherwise skip short title pages at the front.
  let begin = 0
  const mark = book.landmarks?.find((x: Any) => x.type?.includes('bodymatter')), to = mark?.href && (() => { try { return book.resolveHref(mark.href) } catch { return null } })()
  if (to && to.index > 0) begin = sections.slice(0, to.index).reduce((a, n) => a + n, 0)
  else { const i = sections.findIndex((n) => n >= 1500); if (i > 0 && sections.slice(0, i).every((n) => n < 600)) begin = sections.slice(0, i).reduce((a, n) => a + n, 0) }
  begin = begin < last * 0.1 ? Math.max(start, begin) : Math.min(start, last)
  const ch = chapters.filter((c) => c.offset < last && !/project gutenberg/i.test(c.label)).sort((a, b) => a.offset - b.offset)
  const b = book.metadata ?? {}, lang = Array.isArray(b.language) ? b.language[0] : b.language
  return { title: squash(name(b.title)), author: squash(name(b.author)), lang: lang || 'en', words: Math.round(words), chars: last, start: Math.min(start, last), begin, sections, chapters: ch.length ? ch : [{ label: 'Beginning', offset: 0 }] }
}

export interface Look { bg: string; ink: string; hi: string; line: string; size: number; font: string; bold: boolean; align: Align; lead: number; margin: number; para: 'book' | 'indent' | 'space'; hyphens: boolean; spacing: number; /** the picture above a chapter, or nothing */ opening: string }
/** A note as it's shown on the page. Notes by others have their own colour, and arrive with a little movement the first time. */
export interface OnPage extends Moment { tint?: { line: string; dark: string; pen: [string, string] }; fresh?: boolean; /** only roughly here */ rough?: boolean }
export type Align = 'justify' | 'start' | 'center' | 'end' | 'book'
export interface Page { start: number; end: number; turned: boolean; last: boolean; /** page numbers: the first and last one showing, and how many there are */ no: number; to: number; of: number }
export interface Drag { /** where the finger is, 0 to 1 across the page */ move(x: number): void; end(go: boolean): void }
export interface Handlers {
  page(p: Page): void
  tap(x: number, w: number): void
  swipe(dir: 1 | -1): void
  /** A finger starts pulling the page. Returns null if there is nothing to pull. */
  drag(dir: 1 | -1): Drag | null
  hold(s: Span, word: string): void
  sentence(s: Span): boolean
  /** `words` when the passage was tapped, not its mark */ moment(id: string, words?: boolean): void
  link(offset: number): void
  web(url: string): void
}

interface Stop { /** which panel */ n: number; x: number; y: number; w: number; h: number; z: number; tx: number; ty: number }
export class Reader {
  private book: Any; private el: Any; private map: TextMap | null = null; private index = -1; private base: number[] = []
  private moments: OnPage[] = []; private pick: Span | null = null; private look!: Look & { gap: string }; private sizes: number[] = []; private chars = 1; private lang = 'en'; private chapters: Chapter[] = []
  private turning = 0; private waiters: (() => void)[] = []; private dead = false; private blank = false
  now: Page = { start: 0, end: 0, turned: false, last: false, no: 1, to: 1, of: 1 }
  constructor(private host: HTMLElement, private on: Handlers) {
    this.gestures(host.closest<HTMLElement>('[data-page]') ?? host, host.parentElement ?? host)
  }
  async open(file: Blob, info: { sections: number[]; chars: number; words: number; lang: string; chapters: Chapter[] }, look: Look, moments: OnPage[], at: number) {
    this.book = await openEpub(file)
    if (this.dead) return
    this.sizes = info.sections; this.chars = info.chars; this.lang = info.lang; this.chapters = info.chapters; this.look = this.fit(look); this.moments = moments
    let sum = 0; this.base = info.sections.map((n) => (sum += n) - n)
    const el = (this.el = document.createElement('foliate-paginator') as Any)
    // A book with nothing but pictures gives them the whole page
    this.whole = Math.abs((info.sections.reduce((a, n) => a + n, 0) / CELLS) * PICTURE_WORDS - info.words) < 1
    el.setAttribute('margin', this.whole ? '0px' : '14px'); el.setAttribute('gap', this.gap()); el.setAttribute('max-inline-size', '720px')
    el.addEventListener('load', (e: Any) => this.loaded(e.detail.doc, e.detail.index))
    el.addEventListener('create-overlayer', (e: Any) => { const o = new Overlayer(); e.detail.attach(o); this.paint(o) })
    el.addEventListener('relocate', (e: Any) => this.moved(e.detail))
    const glass = document.createElement('div'); glass.className = 'fill'; glass.setAttribute('aria-hidden', 'true'); glass.style.touchAction = 'none'
    el.open(this.book); this.host.append(el, glass); el.setStyles(this.css())
    await this.goTo(at)
    if (this.blank && !this.dead) { while (this.turning) await new Promise((ok) => setTimeout(ok, 16)); await this.turn(1) } // never open on an empty page
  }
  private whole = false
  private gap() { return this.whole ? '0%' : this.look.gap }
  close() { this.dead = true; try { this.el?.destroy() } catch { /* nothing was open */ } this.host.replaceChildren(); this.book?.destroy?.() }

  private fit(l: Look) { return { ...l, size: Math.round(l.size * faceOf(l.font).fit * 10) / 10, gap: ['3.5%', '6.5%', '11%'][l.margin] ?? '6.5%' } }
  private css(): string[] {
    const l = this.look, f = faceOf(l.font), own = l.font === 'book', flow = [
      `line-height:${l.lead}!important`, l.align !== 'book' && `text-align:${l.align}!important`, `hyphens:${l.hyphens ? 'auto' : 'manual'}!important;-webkit-hyphens:${l.hyphens ? 'auto' : 'manual'}!important`,
      l.spacing > 0 && `letter-spacing:${l.spacing * 0.035}em!important;word-spacing:${l.spacing * 0.08}em!important`, l.bold && 'font-weight:700!important', 'hanging-punctuation:allow-end last;orphans:2;widows:2',
    ].filter(Boolean).join(';')
    const para = l.para === 'book' ? '' : l.para === 'space' ? 'p.st-flow{text-indent:0!important;margin-top:0!important;margin-bottom:.85em!important}' : 'p.st-flow{text-indent:1.4em!important;margin-top:0!important;margin-bottom:0!important}p.st-first,:is(h1,h2,h3,h4,hr,header,hgroup)+p.st-flow{text-indent:0!important}'
    const opening = !l.opening ? '' : `.st-open::before{content:"";display:block;height:6.4rem;margin:.4rem 0 1.1rem;background:url("${l.opening}") left center/contain no-repeat}.st-open.st-mid::before{background-position:center}
       .st-first{text-indent:0!important}.st-first::first-letter{-webkit-initial-letter:2;initial-letter:2;margin-right:.12em;font-weight:700}`
    return [
      faceCss(f),
      `html{font-size:${l.size}px!important;background:${l.bg}!important;color:${l.ink}!important;-webkit-text-size-adjust:none;touch-action:none}
       body{${own ? '' : `font-family:${family(f)}!important;`}font-size:1em!important;background:none!important;color:inherit!important;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:none}
       body *:not(svg *){${own ? '' : 'font-family:inherit!important;'}color:inherit!important;background-color:transparent!important;touch-action:none}
       pre,code,kbd,samp{font-family:ui-monospace,monospace!important;white-space:pre-wrap}
       .st-flow{${flow}}${para}
       h1,h2,h3,h4,h1 *,h2 *,h3 *{letter-spacing:normal!important;word-spacing:normal!important}h1{font-size:1.65em!important}h2{font-size:1.4em!important}h3{font-size:1.2em!important}h1,h2,h3,h4{line-height:1.25!important;hyphens:manual;-webkit-hyphens:manual}h1 *,h2 *,h3 *{font-size:inherit!important}
       ${opening}
       .st-mid{text-align:center!important;text-align-last:center!important}.st-head{text-align:start!important}
       a{text-decoration-thickness:1px}
       img,svg{max-width:100%;object-fit:contain}
       figure{margin:1em 0!important;text-align:center!important;break-inside:avoid}figcaption{font-size:.85em!important}
       .st-pic{position:relative;height:calc(100vh - 2px);width:100%;display:flex;align-items:center;justify-content:center;break-after:column;break-inside:avoid;overflow:hidden}.st-pic:last-child{break-after:auto}
       .st-fig{position:relative;flex:none;width:min(100%,calc((100vh - ${this.whole ? 2 : 30}px)*var(--r)))}.st-fig img{display:block;width:100%!important;height:100%!important;max-height:none!important;${isDark(l.bg) ? 'filter:brightness(.88)' : ''}}
       .st-cells{position:absolute;left:0;top:0;width:100%;font-size:1px!important;line-height:1px!important;letter-spacing:0!important;word-spacing:0!important;word-break:break-all;color:transparent!important;pointer-events:none}
       .st-end{white-space:nowrap}
       .st-pin,.st-ring{position:absolute!important;margin:0!important;width:30px!important;height:30px!important;display:flex!important;align-items:center;justify-content:center;transform:translate(-50%,-50%) scale(calc(1/var(--z,1)))}
       .st-pin{border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.5)}.st-ring{border-radius:50%;border:4px solid ${l.line};box-shadow:0 0 0 2.5px #fff,inset 0 0 0 2.5px #fff;pointer-events:none}
       .st-mark:not(.st-pin){margin:0 1px 0 4px;width:22px;height:22px}.st-mark{display:inline-block;border-radius:50%;background:${l.line}!important;vertical-align:-4px;line-height:0;text-indent:0}
      .st-theirs{background:var(--who)!important}${isDark(l.bg) ? '.st-theirs:not(.st-pin) path{fill:#14102A}' : ''}
      .st-new{animation:st-new .9s cubic-bezier(.3,1.5,.5,1)}@keyframes st-new{from{scale:0}40%{scale:0}}@media (prefers-reduced-motion:reduce){.st-new{animation:none}}`,
    ]
  }
  private loaded(doc: Document, index: number) {
    this.index = index
    doc.documentElement.lang ||= this.lang
    const mid = (el: Element) => ['center', 'right', 'end', '-webkit-center', '-webkit-right'].includes(doc.defaultView!.getComputedStyle(el).textAlign)
    const all = [...doc.body.querySelectorAll('p,li,blockquote,dd,div,h1,h2,h3,h4')].map((el) => [el, mid(el)] as const)
    for (const [el, m] of all) el.classList.add(/^h\d$/i.test(el.tagName) ? (m ? 'st-mid' : 'st-head') : m ? 'st-own' : 'st-flow')
    this.map = new TextMap(doc); this.openings(); this.big(); this.marks()
    doc.addEventListener('click', (e) => { if ((e.target as Element).closest?.('a[href]')) e.preventDefault() }, true)
  }
  /** Finds where chapters begin, for the picture above the heading and the large first letter. */
  private openings() {
    const t = this.map!, o = this.base[this.index] ?? 0, size = this.sizes[this.index] ?? 0, w = t.doc.defaultView!
    this.chapters.forEach((c, i) => {
      if (c.offset < o || c.offset >= o + size || Math.min(o + size, this.chapters[i + 1]?.offset ?? Infinity) - c.offset < 1500) return
      const at = c.offset - o, heads = [...t.doc.body.querySelectorAll('h1,h2,h3,h4')].filter((h) => { const x = t.offset(h, 0); return x >= at - 4 && x < at + 400 }); if (!heads.length) return
      const stop = heads[heads.length - 1]!, first = [...t.doc.body.querySelectorAll('p.st-flow')].find((p) => stop.compareDocumentPosition(p) & 4 && p.textContent!.trim().length > 90) as HTMLElement | undefined
      heads[0]!.classList.add('st-open'); if (!first || t.offset(first, 0) > at + 1500) return
      // Some books bring their own large letter, or start with a picture of one
      const a = t.nodes.find((n) => first.contains(n) && n.data.trim())?.parentElement, big = a && a !== first && (parseFloat(w.getComputedStyle(a).fontSize) > parseFloat(w.getComputedStyle(first).fontSize) * 1.25 || w.getComputedStyle(a).float !== 'none')
      if (a && !big && !first.querySelector('img,svg') && /^[“"‘']?\p{L}/u.test(first.textContent!.trim())) first.classList.add('st-first')
    })
  }
  private big() { const d = this.map?.doc.documentElement; if (d) { if (this.look.opening) d.dataset.big = '1'; else delete d.dataset.big } }
  private inSection(m: Moment) { return m.section === this.index }
  /** The place a moment belongs to, found again by its words if the text around it has changed. */
  private place(m: Moment): Span | null {
    const t = this.map!; if (m.spot) return [m.start, m.end]
    if ((m as OnPage).rough) return null
    if (squash(t.text(m.start, m.end)) === squash(m.quote)) return [m.start, m.end]
    return findQuote(t.text(0, t.length), m.quote, m.before, m.after, m.start)
  }
  /** Puts the small play button after the last word of each moment. The book's own text is not changed. */
  private marks() {
    const doc = this.map!.doc
    for (const m of doc.querySelectorAll('.st-mark')) m.remove()
    for (const s of doc.querySelectorAll('.st-end')) { const p = s.parentNode!; s.replaceWith(...s.childNodes); p.normalize() }
    this.map = new TextMap(doc)
    for (const m of this.moments.filter((x) => x.spot && this.inSection(x))) {
      const fig = doc.querySelectorAll<HTMLElement>('.st-fig')[Math.floor(m.start / CELLS)]; if (!fig) continue
      const b = doc.createElement('span'); b.className = 'st-mark st-pin'; b.dataset.m = m.id; b.style.left = `${m.spot!.x * 100}%`; b.style.top = `${m.spot!.y * 100}%`; this.dye(b, m)
      b.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 22 22" fill="#fff"><path d="${m.kind === 'voice' ? 'M8 5.5l8 5.5-8 5.5z' : 'M6 6.5h10v2H6zM6 10h10v2H6zM6 13.5h6v2H6z'}"/></svg>`; fig.append(b)
    }
    // The last one first: each mark goes right after the words, so a conversation reads from left to right
    for (const m of this.moments.filter((x) => (x.kind !== 'mark' || x.tint) && !x.spot && this.inSection(x)).reverse()) {
      const at = this.place(m) ?? (m.rough ? this.roughly(m) : null); if (!at) continue
      const r = this.map.range(at[1] - 1, at[1]), n = r.endContainer as Text, cut = r.endOffset
      const tail = n.data.slice(0, cut).search(/\S+\s*$/), word = cut - tail > 16 ? cut - 1 : tail, /* Chinese and Japanese have no spaces */ a = doc.createRange(), box = doc.createElement('span'), b = doc.createElement('span')
      box.className = 'st-end'; b.className = 'st-mark'; b.dataset.m = m.id; this.dye(b, m)
      b.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22" fill="#fff"><path d="${m.kind === 'voice' ? 'M8 5.5l8 5.5-8 5.5z' : 'M6 6.5h10v2H6zM6 10h10v2H6zM6 13.5h6v2H6z'}"/></svg>`
      a.setStart(n, Math.max(0, word)); a.setEnd(n, cut); a.surroundContents(box); box.append(b)
      this.map = new TextMap(doc)
    }
  }
  private dye(b: HTMLElement, m: OnPage) { if (!m.tint) return; b.classList.add('st-theirs'); if (m.fresh) b.classList.add('st-new'); b.style.setProperty('--who', this.dark() ? m.tint.dark : m.tint.line) }
  private dark() { return [1, 3, 5].reduce((a, i) => a + parseInt(this.look.bg.slice(i, i + 2), 16), 0) < 380 }
  /** The end of the sentence nearest to where a note would be, when this copy doesn't have its words. */
  private roughly(m: Moment): Span | null { const t = this.map!, s = t.text(0, t.length), at = Math.min(m.start, s.length - 1); if (at < 0) return null; const [a, b] = sentenceAt(s.slice(Math.max(0, at - 900), at + 900), Math.min(at, 900), this.lang), o = Math.max(0, at - 900); return b > a ? [o + a, o + b] : null }
  /** Where to show a note that's only roughly here, as a place in the whole book. */
  near(m: Moment): Span | null { const p = this.map && this.inSection(m) ? this.roughly(m) : null, o = this.base[m.section] ?? 0; return p && [o + p[0], o + p[1]] }
  private overlay() { return this.el?.getContents()[0]?.overlayer }
  private paint(o = this.overlay()) {
    if (!o || !this.map) return
    const map = this.map, dark = this.dark(), spots = (mark: boolean) => this.moments.filter((x) => (x.kind === 'mark') === mark && !x.spot && this.inSection(x)).map((x) => ({ at: this.place(x), who: x.tint ? (mark ? x.tint.pen[dark ? 1 : 0] : dark ? x.tint.dark : x.tint.line) : '' })).filter((x): x is { at: Span; who: string } => !!x.at), own = spots(false), kept = spots(true)
    const cuts = [...new Set(own.flatMap((x) => x.at))].sort((a, b) => a - b), color = this.look.line, size = this.look.size
    o.add('lines', map.range(0, 1), () => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('fill', color)
      for (const p of kept) g.append(this.pen(map, p.at, p.who || undefined))
      const bar = (x: number, y: number, w: number, h: number, who = '') => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries({ x, y, width: w, height: h, ...(who && { fill: who }) })) r.setAttribute(k, String(v)); g.append(r) }
      cuts.slice(0, -1).forEach((a, i) => {
        const b = cuts[i + 1]!, on = own.filter(({ at: [x, y] }) => x <= a && y >= b), n = on.length, first = on[0]?.who ?? '', second = on.find((x) => x.who !== first)?.who ?? first
        if (n) for (const r of map.rects(a, b)) { const y = r.height > size * 2.1 ? r.bottom - size * 0.3 : (r.top + r.bottom) / 2 + size * 0.5; if (n > 1) { bar(r.left, y, r.width, 2, first); bar(r.left, y + 4, r.width, 2, second) } else bar(r.left, y, r.width, 3, first) }
      })
      return g
    })
    this.showPick()
  }
  /** Marks the chosen words. Drawn like a highlighter pen, so the letters stay sharp on light and dark pages. */
  private showPick() {
    const doc = this.map?.doc; doc?.querySelector('.st-ring')?.remove()
    const at = this.pick && this.spot && this.local(this.pick), fig = at && doc!.querySelectorAll('.st-fig')[Math.floor(at[0] / CELLS)]
    if (this.spot && fig) { const g = doc!.createElement('span'); g.className = 'st-ring'; g.style.left = `${this.spot.x * 100}%`; g.style.top = `${this.spot.y * 100}%`; fig.append(g); this.overlay()?.remove('pick'); return }
    const o = this.overlay(), p = this.pick && this.local(this.pick), map = this.map; if (!o || !map) return
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(this.look.bg.slice(i, i + 2), 16)) as [number, number, number]
    o.element.style.mixBlendMode = r + g + b < 380 ? 'lighten' : 'multiply'
    o.remove('pick'); if (!p) return
    const dark = r + g + b < 380; o.add('pick', map.range(...p), () => this.pen(map, p, Array.isArray(this.own) ? this.own[dark ? 1 : 0] : this.own ? (dark ? '#54407F' : '#DDD0FF') : undefined))
  }
  private pen(map: TextMap, p: Span, color = this.look.hi) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'g'); box.setAttribute('fill', color)
    for (const q of map.rects(...p)) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries(this.stroke(q))) e.setAttribute(k, String(v)); box.append(e) }
    return box
  }
  /** How much of the page the pen covers for one line of words. */
  private stroke(q: DOMRect) { const size = this.look.size, h = Math.max(size * 1.42, q.height > size * 2.1 ? q.height * 0.8 : 0); return { x: q.left - 1, y: (q.top + q.bottom) / 2 - h / 2, width: q.width + 2, height: h } }
  /** The highlighted lines of some words, as they are on the screen, and the page around them. Nothing for a picture. */
  lit(p: Span | null): { page: DOMRect; cols: number; bg: string; lines: { x: number; y: number; width: number; height: number }[] } | null {
    const l = p && this.local(p), f = this.frame(), page = this.host.getBoundingClientRect(); if (!p || !l || !f || !this.map || this.isPicture(p)) return null
    const lines = this.map.rects(...l).map((q) => { const s = this.stroke(q); return { ...s, x: s.x + f.left, y: s.y + f.top } }).filter((q) => q.x > page.left + 3 && q.x < page.right - 3)
    return lines.length ? { page, cols: this.cols, bg: this.look.bg, lines } : null
  }
  private local([a, b]: Span): Span | null { const o = this.base[this.index] ?? 0, n = this.sizes[this.index] ?? 0; return a < o + n && b > o ? [Math.max(0, a - o), Math.min(n, b - o)] : null }
  private spot: Spot | null = null
  private own: boolean | [string, string] = false
  /** `own` marks the line a moment belongs to, in the colour of the moment: lavender, or the one of whoever left it. */
  setPick(p: Span | null, own: boolean | [string, string] = false) { this.pick = p; this.own = own; if (!p) this.spot = null; this.showPick() }
  /** Whether these characters stand for a picture. */
  isPicture([a]: Span) { const p = this.local([a, a + 1]); return !!p && !!this.map && this.map.text(p[0], p[0] + 1) === CELL }
  /** The place on a picture under a finger, as a position in the book. */
  private spotAt(x: number, y: number): Span | null {
    const at = this.inDoc(x, y), pic = at && this.map?.doc.elementFromPoint(...at)?.closest('.st-pic'); if (!at || !pic) return null
    const all = [...this.map!.doc.querySelectorAll('.st-pic')], q = pic.querySelector('.st-fig')!.getBoundingClientRect(), in01 = (n: number) => Math.round(Math.max(0.01, Math.min(0.99, n)) * 1e4) / 1e4
    this.spot = { x: in01((at[0] - q.left) / q.width), y: in01((at[1] - q.top) / q.height) }
    const a = (this.base[this.index] ?? 0) + all.indexOf(pic) * CELLS + cellAt(this.spot); return [a, a + 1]
  }
  // ---- looking closer at a picture
  private z = 1; private zx = 0; private zy = 0
  get zoomed() { return this.z > 1 }
  private frame() { return (this.map?.doc.defaultView?.frameElement as HTMLElement | null)?.getBoundingClientRect() }
  /** From a place on the screen to the same place inside the book's own page. */
  private inDoc(x: number, y: number): [number, number] | null { const f = this.frame(); return f ? [(x - f.left) / this.z, (y - f.top) / this.z] : null }
  private zoom(z: number, x: number, y: number, smooth = false) {
    if (!this.el) return
    this.z = z < 1.04 ? 1 : Math.min(5, z); const w = this.host.clientWidth, h = this.host.clientHeight
    this.zx = Math.min(0, Math.max(w - w * this.z, x)); this.zy = Math.min(0, Math.max(h - h * this.z, y))
    Object.assign(this.el.style, { transformOrigin: '0 0', transition: smooth ? 'transform .22s ease-out' : 'none', transform: this.z === 1 && !smooth ? 'none' : `translate(${this.zx}px,${this.zy}px) scale(${this.z})` })
    this.map?.doc.documentElement.style.setProperty('--z', String(this.z))
  }
  /** Changes the size while the place under the finger stays put. */
  private zoomAt(z: number, x: number, y: number, smooth = false) { const h = this.host.getBoundingClientRect(), k = Math.min(5, Math.max(1, z)), u = x - h.left, v = y - h.top; this.zoom(k, u - ((u - this.zx) / this.z) * k, v - ((v - this.zy) / this.z) * k, smooth) }
  /** The same with a mouse wheel or a trackpad. */
  closer(by: number, x: number, y: number) { if (!this.turning && this.isPicture([this.now.start, 0])) { this.unguide(); this.drop(); this.zoomAt(this.z * by, x, y) } }
  private flat() { this.unguide(); this.drop(); if (this.z > 1) this.zoom(1, 0, 0) }
  // ---- panel by panel, and speech bubbles
  private known = new Map<string, { panels?: Box[]; pixels?: Pixels }>()
  /** The picture on this page, and where it sits inside the book's own page. */
  private figure() {
    if (!this.isPicture([this.now.start, 0])) return null
    const pic = this.map!.doc.querySelectorAll('.st-pic')[Math.floor((this.now.start - (this.base[this.index] ?? 0)) / CELLS)], img = pic?.querySelector('img'); if (!img?.naturalWidth) return null
    let known = this.known.get(img.src); if (!known) { if (this.known.size > 3) this.known.delete(this.known.keys().next().value!); this.known.set(img.src, (known = {})) }
    return { img, q: pic!.querySelector('.st-fig')!.getBoundingClientRect(), known }
  }
  private pixels(img: HTMLImageElement, w: number): Pixels {
    const c = document.createElement('canvas'), h = Math.round((w * img.naturalHeight) / img.naturalWidth); c.width = w; c.height = h
    const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return { w, h, data: x.getImageData(0, 0, w, h).data }
  }
  /** A stop on the way through a page: a panel, or half of a wide one, in the page's own measurements. */
  private guide: { stops: Stop[]; i: number } | null = null
  /** Set while a page turns, so the next page starts at its first panel, or its last when going back. */
  private onward: 0 | 1 | -1 = 0
  private shade: HTMLElement | null = null; private glance = 0
  get guided() { return !!this.guide }
  private stops(): Stop[] {
    const f = this.figure(), fr = this.frame(), h = this.host.getBoundingClientRect(); if (!f || !fr) return []
    const W = h.width, H = h.height, ox = (fr.left - h.left - this.zx) / this.z + f.q.left, oy = (fr.top - h.top - this.zy) / this.z + f.q.top
    f.known.panels ??= panelsOf(this.pixels(f.img, 420))
    return f.known.panels.flatMap((b, n) => {
      const x = ox + b.x * f.q.width, y = oy + b.y * f.q.height, w = b.w * f.q.width, t = b.h * f.q.height, fit = Math.min((W - 12) / w, (H - 12) / t, 3.4)
      // A panel as wide as the page would hardly grow, so it's shown larger in two steps, left then right
      const k = fit < 1.5 && w > t * 0.75 ? Math.min((H - 12) / t, 1.9) : fit, two = w * k > W * 1.2, z = two ? k : fit, at = (cx: number): Stop => ({ n, x, y, w, h: t, z, tx: W / 2 - cx * z, ty: H / 2 - (y + t / 2) * z })
      return two ? [at(x + (W / 2 - 6) / z), at(x + w - (W / 2 - 6) / z)] : [at(x + w / 2)]
    })
  }
  private show(i: number) {
    const g = this.guide!, s = g.stops[i]; g.i = i; this.drop()
    this.shade ??= (() => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;left:0;top:0;border-radius:3px;pointer-events:none;opacity:0;box-shadow:0 0 0 3000px rgba(12,8,18,.86)'; this.host.append(d); return d })()
    const move = 'cubic-bezier(.35,.05,.2,1)', d = this.shade.style
    if (!s) { d.opacity = '0'; this.zoom(1, 0, 0, true); return }
    this.z = s.z; this.zx = s.tx; this.zy = s.ty
    Object.assign(this.el.style, { transformOrigin: '0 0', transition: `transform .34s ${move}`, transform: `translate(${s.tx}px,${s.ty}px) scale(${s.z})` }); this.map?.doc.documentElement.style.setProperty('--z', String(s.z))
    const place = () => { d.width = `${s.w * s.z}px`; d.height = `${s.h * s.z}px`; d.transform = `translate(${s.x * s.z + s.tx}px,${s.y * s.z + s.ty}px)` }
    if (d.opacity === '0') { d.transition = 'none'; place(); void this.shade.offsetWidth }
    d.transition = `transform .34s ${move},width .34s ${move},height .34s ${move},opacity .3s`; place(); d.opacity = '1'
  }
  /** Starts going panel by panel, from a place on the screen or from the first panel. False when the page has no panels. */
  startGuide(x?: number, y?: number): boolean {
    this.drop(); const stops = this.stops(); if (!stops.length) return false
    let i = 0; const p = x === undefined ? null : this.inHost(x, y!)
    if (p) { const far = (s: Stop) => Math.hypot(Math.max(s.x - p[0], 0, p[0] - s.x - s.w), Math.max(s.y - p[1], 0, p[1] - s.y - s.h)) * 1000 + Math.abs((this.host.clientWidth / 2 - s.tx) / s.z - p[0]); i = stops.reduce((b, s, k) => (far(s) < far(stops[b]!) ? k : b), 0) }
    this.guide = { stops, i }; this.show(i); return true
  }
  private unguide() { clearTimeout(this.glance); this.guide = null; this.shade?.remove(); this.shade = null }
  stopGuide() { this.unguide(); this.drop(); this.zoom(1, 0, 0, true) }
  /** The next or previous panel. False when the page has to turn instead. */
  step(dir: 1 | -1): boolean { const g = this.guide; if (!g || this.turning || !g.stops[g.i + dir]) return false; this.show(g.i + dir); return true }
  private arrive() {
    const dir = this.onward; this.onward = 0; this.unguide(); if (!dir || !this.isPicture([this.now.start, 0])) return
    // A moment to see the whole page, then on to its first panel. A page without panels is a stop of its own.
    this.guide = { stops: [], i: 0 }; const start = this.now.start
    this.glance = window.setTimeout(() => { if (this.dead || !this.guide || this.now.start !== start || this.lifted) return; const stops = this.stops(); this.guide = { stops, i: 0 }; if (stops.length) this.show(dir > 0 ? 0 : stops.length - 1) }, 420)
  }
  private inHost(x: number, y: number): [number, number] { const h = this.host.getBoundingClientRect(); return [(x - h.left - this.zx) / this.z, (y - h.top - this.zy) / this.z] }
  /** A speech bubble held up for reading, and the place on the screen it came from. */
  private lifted: { el: HTMLElement; x: number; y: number } | null = null
  private lift(x: number, y: number): boolean {
    const f = this.figure(), at = this.inDoc(x, y), fr = this.frame(); if (!f || !at || !fr) return false
    const u = (at[0] - f.q.left) / f.q.width, v = (at[1] - f.q.top) / f.q.height; if (u < 0 || v < 0 || u > 1 || v > 1) return false
    f.known.pixels ??= this.pixels(f.img, 900); const b = bubbleAt(f.known.pixels, u, v); if (!b) return false
    const h = this.host.getBoundingClientRect(), z = this.z, w0 = b.w * f.q.width * z, h0 = b.h * f.q.height * z, x0 = fr.left - h.left + (f.q.left + b.x * f.q.width) * z, y0 = fr.top - h.top + (f.q.top + b.y * f.q.height) * z
    const k = Math.min(Math.max(2.5 / Math.sqrt(z), 1.25), (h.width - 24) / w0, (h.height - 60) / h0), w = w0 * k, t = h0 * k, in_ = (n: number, size: number, all: number) => Math.max(12, Math.min(all - size - 12, n)), X = in_(x0 + w0 / 2 - w / 2, w, h.width), Y = in_(y0 + h0 / 2 - t / 2, t, h.height)
    // Cut out along the bubble's own outline
    const mask = document.createElement('canvas'); mask.width = b.mw; mask.height = b.mh; const m = mask.getContext('2d')!, d = m.createImageData(b.mw, b.mh); b.mask.forEach((on, i) => { d.data[i * 4 + 3] = on * 255 }); m.putImageData(d, 0, 0)
    const c = document.createElement('canvas'), dpr = Math.min(3, devicePixelRatio); c.width = Math.round(w * dpr); c.height = Math.round(t * dpr); const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'
    g.drawImage(mask, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.drawImage(f.img, b.x * f.img.naturalWidth, b.y * f.img.naturalHeight, b.w * f.img.naturalWidth, b.h * f.img.naturalHeight, 0, 0, c.width, c.height)
    this.drop(); const el = document.createElement('div'); el.className = 'fill'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = 'pointer-events:none;background:rgba(12,8,18,.5)'
    c.style.cssText = `position:absolute;left:${X}px;top:${Y}px;width:${w}px;height:${t}px;filter:drop-shadow(0 5px 14px rgba(0,0,0,.45))`; el.append(c); this.host.append(el)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { el.animate([{ backgroundColor: 'transparent' }, {}], 200); c.animate([{ transformOrigin: '0 0', transform: `translate(${x0 - X}px,${y0 - Y}px) scale(${1 / k})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,1.2,.4,1)' }) }
    this.lifted = { el, x, y }; return true
  }
  private drop() { this.lifted?.el.remove(); this.lifted = null }
  setMoments(m: OnPage[]) { this.moments = m; if (this.map) { this.marks(); this.paint() } }
  setLook(l: Look) { const gap = this.look?.gap; this.look = this.fit(l); const wide = this.el && gap !== this.look.gap; if (wide) this.el.setAttribute('gap', this.gap()); this.el?.setStyles(this.css()); if (wide) this.el.render(); this.big(); if (this.map) this.paint() }
  /** What a passage says, with a little of the text either side for finding it again. */
  passage([a, b]: Span) {
    const p = this.local([a, b]); if (!p || !this.map) return null
    const [x, y] = p, t = this.map
    if (t.text(x, x + 1) === CELL) return { section: this.index, start: x, end: x + 1, quote: '', before: '', after: '', spot: this.spot ?? { x: 0.93, y: 0.05 } }
    return { section: this.index, start: x, end: y, quote: t.text(x, y), before: t.text(Math.max(0, x - 40), x), after: t.text(y, y + 40) }
  }
  /** Names in the part of the book being read. */
  names() { return this.map ? namesIn(this.map.text(0, this.map.length)) : [] }
  private texts = new Map<number, string>()
  /** Looks through the whole book, handing over what it finds as it goes. Stops when `go` says so. */
  async search(words: string, go: () => boolean, found: (f: Found[]) => void, max = 200) {
    let left = max
    for (let i = 0; i < this.sizes.length && left > 0; i++) {
      if (!this.sizes[i]) continue
      let t = this.texts.get(i)
      if (t === undefined) { try { const d: Document = await this.book.sections[i].createDocument(), m = new TextMap(d); t = listing(d) ? '' : m.text(0, m.length) } catch { t = '' } this.texts.set(i, t) }
      if (this.dead || !go()) return
      const hits = findAll(t, words, left).map((f) => ({ ...f, at: f.at + this.base[i]! })).filter((f) => f.at < this.chars); left -= hits.length
      if (hits.length) found(hits)
      if (i % 6 === 5) await new Promise((ok) => setTimeout(ok))
    }
  }
  /** The first whole sentence on the page, for thoughts about the page itself. */
  firstSentence(): Span {
    const o = this.base[this.index] ?? 0, t = this.map!, a = this.now.start - o
    for (let i = a; i < this.now.end - o; i++) if (/\S/.test(t.text(i, i + 1))) { const s = this.sentence(i); if (s && s[0] >= a) return [o + s[0], o + s[1]]; if (s) i = Math.max(i, s[1]) }
    const s = this.sentence(a) ?? [a, a + 1]; return [o + s[0], o + s[1]]
  }
  private block(at: number): Span {
    const t = this.map!, r = t.range(at, at + 1); let el = r.startContainer.parentElement!
    const w = t.doc.defaultView!
    while (el.parentElement && el !== t.doc.body && /^(inline|contents|ruby)/.test(w.getComputedStyle(el).display)) el = el.parentElement
    const inside = t.nodes.filter((n) => el.contains(n)); if (!inside.length) return [at, at + 1]
    const last = inside[inside.length - 1]!
    return [t.offset(inside[0]!, 0), t.offset(last, last.data.length)]
  }
  private sentence(at: number): Span | null { const t = this.map!, [a, b] = this.block(at), [x, y] = sentenceAt(t.text(a, b), at - a, this.lang); return y > x ? [a + x, a + y] : null }
  private wordAt(at: number) {
    const [a, b] = this.block(at), s = this.map!.text(a, b), k = at - a, inside = /[\p{L}\p{M}\p{N}’'-]/u; let x = k, y = k
    while (x > 0 && inside.test(s[x - 1]!)) x--; while (y < s.length && inside.test(s[y]!)) y++
    return s.slice(x, y).replace(/^[’'-]+|[’'-]+$/g, '').replace(/[’']s$/, '')
  }
  private sentenceNear(x: number, y: number): Span | null { const at = this.charNear(x, y); return at === null ? null : this.sentence(at) }
  private charNear(x: number, y: number): number | null {
    const t = this.map; if (!t) return null
    for (const d of [0, 6, -6, 12, -12]) {
      const el = t.doc.elementFromPoint(x, y + d); if (!el || el === t.doc.body || el === t.doc.documentElement || el.closest('.st-pic')) continue
      let best = -1, dist = 16
      for (const n of t.nodes) {
        if (!el.contains(n) || !n.data.trim()) continue
        const r = t.doc.createRange(); r.selectNodeContents(n)
        for (const q of r.getClientRects()) { const g = Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)); if (g < dist) { dist = g; best = t.at[t.nodes.indexOf(n)]! + this.charAt(n, x, y) } }
        if (dist === 0) break
      }
      if (best >= 0) return best
    }
    return null
  }
  /** The letter under the finger, found by halving. */
  private charAt(n: Text, x: number, y: number): number {
    const r = n.ownerDocument!.createRange(); let lo = 0, hi = n.data.length - 1
    while (lo < hi) {
      const m = (lo + hi) >> 1; r.setStart(n, lo); r.setEnd(n, m + 1)
      const hit = [...r.getClientRects()].some((q) => y >= q.top - 4 && y <= q.bottom + 4 && x >= q.left - 1 && x <= q.right + 1)
      if (hit) hi = m; else lo = m + 1
    }
    return lo
  }
  private momentAt(at: number): Moment | null {
    const hit = this.moments.filter((m) => { const p = this.inSection(m) && this.place(m); return p && at >= p[0] && at < p[1] })
    return hit.sort((a, b) => a.end - a.start - (b.end - b.start))[0] ?? null
  }

  /** Every touch lands on a sheet of glass over the book, so a finger is never lost when the section underneath changes. */
  private gestures(target: HTMLElement, sheet: HTMLElement) {
    // The frame around the page turns pages too. Buttons and panels look after themselves.
    const ours = (e: Event) => e.target === target || sheet.contains(e.target as Node)
    const frame = () => this.frame()
    let two: { id: number; x: number; y: number; far: number; z: number } | null = null, zx = 0, zy = 0, tapAt = 0, tapTimer = 0, tx = 0, ty = 0
    const onPicture = () => this.isPicture([this.now.start, 0])
    const near = (x: number, y: number) => { const f = frame(); return f ? this.sentenceNear(x - f.left, y - f.top) : null }
    /** For holding: a finger beside a short line or between paragraphs still means the nearest sentence. */
    const closest = (x: number, y: number) => { const l = target.getBoundingClientRect().left + 44; for (const d of [0, 18, -18, 36, -36, 60, -60]) for (const at of [x, (x + l) / 2, l]) { const s = near(at, y + d); if (s) return s } return null }
    let id: number | null = null /* iOS uses negative ids too */, x0 = 0, y0 = 0, held = false, timer = 0, drag: Drag | null = null, asked = false, dir: 1 | -1 = 1, px = 0, py = 0, pt = 0, speed = 0, again = () => {}
    const end = () => { clearTimeout(timer); id = null }
    target.addEventListener('pointerdown', (e) => {
      if (!ours(e)) return
      if (!e.isPrimary) {
        if (id !== null && !held && !two && onPicture() && !this.turning) { this.unguide(); this.drop(); two = { id: e.pointerId, x: e.clientX, y: e.clientY, far: Math.max(20, Math.hypot(e.clientX - px, e.clientY - py)), z: this.z } }
        clearTimeout(timer); if (!two) id = null; drag?.end(false); drag = null; return
      }
      two = null; zx = this.zx; zy = this.zy; py = e.clientY
      id = e.pointerId; x0 = px = e.clientX; y0 = e.clientY; pt = e.timeStamp; speed = 0; held = asked = false; drag = null; clearTimeout(timer)
      const choose = () => { const up = this.lifted, spot = id !== null && this.spotAt(up?.x ?? x0, up?.y ?? y0); this.drop(); if (spot) { held = true; this.on.hold(spot, ''); return } const s = closest(x0, y0); if (id !== null && s) { held = true; const o = this.base[this.index] ?? 0; const f = frame(), at = f && this.charNear(x0 - f.left, y0 - f.top); this.on.hold([o + s[0], o + s[1]], typeof at === 'number' ? this.wordAt(at) : '') } }
      if (e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey)) { choose(); held = true; return }
      again = choose; timer = window.setTimeout(choose, 420)
    })
    target.addEventListener('pointermove', (e) => {
      if (two && (e.pointerId === two.id || e.pointerId === id)) { // two fingers: the picture follows both
        const ax = px, ay = py, bx = two.x, by = two.y; if (e.pointerId === id) { px = e.clientX; py = e.clientY } else { two.x = e.clientX; two.y = e.clientY }
        const cx = (px + two.x) / 2, cy = (py + two.y) / 2; this.zx += cx - (ax + bx) / 2; this.zy += cy - (ay + by) / 2
        this.zoomAt((two.z * Math.hypot(two.x - px, two.y - py)) / two.far, cx, cy); return
      }
      if (e.pointerId !== id || held) return
      if (this.guide && this.zoomed) { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(timer); return }
      py = e.clientY; if (this.zoomed) { px = e.clientX; if (Math.hypot(px - x0, py - y0) > 10) clearTimeout(timer); this.zoom(this.z, zx + px - x0, zy + py - y0); return }
      const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.hypot(dx, dy) > 10) clearTimeout(timer)
      if (e.timeStamp > pt) { speed = speed * 0.4 + ((e.clientX - px) / (e.timeStamp - pt)) * 0.6; px = e.clientX; pt = e.timeStamp }
      if (!asked && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { asked = true; dir = dx < 0 ? 1 : -1; drag = this.on.drag(dir) }
      const h = target.getBoundingClientRect(); drag?.move((e.clientX - h.left) / h.width)
    })
    target.addEventListener('pointercancel', (e) => { two = null; if (e.pointerId !== id) return; end(); drag?.end(false); drag = null })
    target.addEventListener('contextmenu', (e) => { if (ours(e)) e.preventDefault() })
    target.addEventListener('pointerup', (e) => {
      if (two && (e.pointerId === two.id || e.pointerId === id)) { two = null; end(); return }
      if (e.pointerId !== id) return
      end(); if (held) return
      const dx = e.clientX - x0, dy = e.clientY - y0, along = dx * -dir, fast = speed * -dir
      if (drag) { drag.end(fast > 0.25 || (along > 60 && fast > -0.25)); drag = null; return }
      if (Math.hypot(dx, dy) > 14) this.drop()
      if (this.zoomed && !this.guide && Math.hypot(dx, dy) > 14) { // pulling past the edge of an enlarged picture turns the page
        const w = this.host.clientWidth, over = dx < 0 ? zx <= w - w * this.z + 2 : zx >= -2; if (over && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) this.on.swipe(dx < 0 ? 1 : -1); return
      }
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) return this.on.swipe(dx < 0 ? 1 : -1)
      if (Math.hypot(dx, dy) > 14) return
      const f = this.inDoc(e.clientX, e.clientY), t = f && this.map!.doc.elementFromPoint(...f), mark = t?.closest('.st-mark') as HTMLElement | null
      if (mark) return this.on.moment(mark.dataset.m!)
      const a = t?.closest('a[href]')
      if (a) return void this.follow(a.getAttribute('href')!)
      if (t?.closest('.st-pic')) {
        const was = this.spot, h = this.host.getBoundingClientRect(), x = e.clientX, y = e.clientY, side = (x - h.left) / h.width, at = this.spotAt(x, y); if (at && this.on.sentence(at)) return
        this.spot = was
        const up = !!this.lifted, edge = side > 0.86 || side < 0.14
        // Bubbles first. Tapping anywhere else puts an enlarged one back. The edges of the screen always turn.
        if ((up || !edge) && this.lift(x, y)) { clearTimeout(tapTimer); tapAt = 0; return }
        if (up) { this.drop(); tapAt = 0; return }
        if (edge && (!this.zoomed || this.guide)) return this.on.tap(side > 0.5 ? h.width : 0, h.width)
        clearTimeout(tapTimer)
        if (e.timeStamp - tapAt < 300 && Math.hypot(x - tx, y - ty) < 40) { tapAt = 0; if (this.guide || this.zoomed) return this.stopGuide(); if (!this.startGuide(x, y)) this.zoomAt(2.4, x, y, true); return }
        tapAt = e.timeStamp; tx = x; ty = y; tapTimer = window.setTimeout(() => { if (!this.dead) this.on.tap(h.width / 2, h.width) }, 300); return
      }
      const s = near(e.clientX, e.clientY), o = this.base[this.index] ?? 0
      if (s && this.on.sentence([o + s[0], o + s[1]])) return
      const m = s && this.momentAt(s[0]); if (m) return this.on.moment(m.id, true)
      const h = this.host.getBoundingClientRect(), x = e.clientX - h.left
      if (e.pointerType === 'mouse' && e.timeStamp - tapAt < 400 && Math.hypot(e.clientX - tx, e.clientY - ty) < 8) { tapAt = 0; id = e.pointerId; again(); id = null; return }
      tapAt = e.timeStamp; tx = e.clientX; ty = e.clientY; this.on.tap(x, h.width)
    })
  }
  private async follow(href: string) {
    const full = this.book.sections[this.index]?.resolveHref?.(href) ?? href
    if (this.book.isExternal(full)) return this.on.web(href)
    const r = this.book.resolveHref(full); if (!r || r.index < 0) return
    let o = 0
    try { const doc = r.index === this.index ? this.map!.doc : await this.book.sections[r.index].createDocument(), m = new TextMap(doc), el = r.anchor?.(doc); if (el?.parentNode) o = m.offset(el.parentNode, [...el.parentNode.childNodes].indexOf(el)) } catch { /* go to the section */ }
    if (this.sizes[r.index]) this.on.link(this.base[r.index]! + Math.min(o, this.sizes[r.index]! - 1))
  }

  private moved({ range, index, reason }: Any) {
    const { page, pages } = this.el
    // the engine passes through an empty page on its way to the next section
    if (!range || !this.map || index !== this.index || page < 1 || page > pages - 2) return
    const o = this.base[index]!, t = this.map, straight = this.el.scrollProp === 'scrollLeft' && this.el.getAttribute('dir') !== 'rtl'
    const a = o + (straight ? this.edge(page - 1) : t.offset(range.startContainer, range.startOffset)), b = o + (straight ? this.edge(page) : t.offset(range.endContainer, range.endOffset))
    const lastOf = page >= pages - 2, end = lastOf ? o + this.sizes[index]! : Math.max(a, b)
    this.blank = a >= b && ![...t.doc.querySelectorAll('img,svg,image,video,hr,canvas')].some((x) => { const q = x.getBoundingClientRect(); return !x.closest('.st-mark') && q.width > 2 && Math.floor((q.left + 1) / this.el.size) === page - 1 })
    if (this.guide && a !== this.now.start && !this.onward) this.onward = a > this.now.start ? 1 : -1
    this.now = { start: a, end, turned: this.turning > 0 && reason !== 'anchor', last: end >= this.chars - 1, ...this.numbers(index, page, pages - 2) }
    this.waiters.splice(0).forEach((f) => f())
    if (this.onward && !this.blank) this.arrive()
    this.on.page(this.now)
  }
  // ---- page numbers
  // Only the part of the book being read is laid out, so the length of the other parts is worked out from it until they've been seen.
  private seen = new Map<number, number>(); private shape = ''; private per = 0; private by = -1; private cols = 1
  private latest = { index: -1, times: 0, was: undefined as number | undefined }
  /** What was measured before, for each book and page size, so the numbers are the same when the book is opened again. */
  private static measured = new Map<string, { seen: Map<number, number>; per: number; by: number }>()
  /** How many pages a part of the book has. Two pages side by side count as two. */
  private count(i: number): number {
    const n = Math.min(this.sizes[i] ?? 0, this.chars - (this.base[i] ?? 0)); if (n <= 0) return 0
    const known = this.seen.get(i); if (known) return Math.max(this.cols, Math.ceil(((known / this.cols) * n) / this.sizes[i]!) * this.cols)
    return Math.max(1, this.whole ? Math.ceil(n / CELLS / this.cols) : Math.round(n / this.per)) * this.cols
  }
  private before(i: number) { let n = 0; for (let k = 0; k < i; k++) n += this.count(k); return n }
  private numbers(index: number, page: number, screens: number) {
    const { size, look } = { size: this.el.size as number, look: this.look }, high = this.host.clientHeight, shape = [size, high, look.size, look.font, look.bold, look.lead, look.margin, look.para, look.spacing, look.hyphens, !!look.opening].join()
    if (shape !== this.shape) { this.shape = shape; const old = Reader.measured.get(`${this.chars},${this.sizes.length},${shape}`); this.seen = old?.seen ?? new Map(); this.by = old?.by ?? -1; this.latest = { index: -1, times: 0, was: undefined }; this.per = old?.per ?? 0; const c = parseFloat(this.map!.doc.documentElement.style.columnWidth); this.cols = c ? Math.max(1, Math.round(size / (c + size * (parseFloat(this.gap()) / 100)))) : 1 }
    // The first measure of a part can come before its letters have settled. If the reader has moved on since, it isn't kept.
    if (index !== this.latest.index) { const { index: i, times, was } = this.latest; if (times === 1) { if (was) this.seen.set(i, was); else this.seen.delete(i) } this.latest = { index, times: 0, was: this.seen.get(index) } }
    this.latest.times++; this.seen.set(index, screens * this.cols)
    // A long part gives a good measure of the others, and is followed when it's corrected. Until one is seen, the size of the letters does.
    if (this.by < 0 || this.by === index) { this.by = screens >= 5 ? index : -1; this.per = screens >= 5 ? this.sizes[index]! / screens : Math.max(200, (size * high * 0.86) / (look.size * look.size * look.lead * 0.47)) }
    Reader.measured.set(`${this.chars},${this.sizes.length},${shape}`, { seen: this.seen, per: this.per, by: this.by })
    const of = Math.max(1, this.before(this.sizes.length)), no = Math.min(of, this.before(index) + (page - 1) * this.cols + 1)
    return { no, to: Math.min(of, no + this.cols - 1), of }
  }
  /** The page number of a place in the book. */
  pageOf(at: number): number {
    if (at >= this.now.start && at < this.now.end) return this.now.no
    let i = this.sizes.length - 1; while (i > 0 && (this.base[i]! > at || !this.sizes[i])) i--
    const n = this.count(i), size = Math.max(1, Math.min(this.sizes[i]!, this.chars - this.base[i]!)); return Math.max(1, Math.min(this.now.of, this.before(i) + Math.min(n - 1, Math.floor(((at - this.base[i]!) / size) * n)) + 1))
  }
  /** Where some words, or a pin on a picture, are on the screen. When a sentence runs over two columns, it's the column it ends in. */
  where(p: Span | null, spot: Spot | null = null): { left: number; right: number; top: number; bottom: number } | null {
    const l = p && this.local(p), f = this.frame(), h = this.host.getBoundingClientRect(); if (!l || !f || !this.map) return null
    if (this.isPicture(p)) {
      const fig = this.map.doc.querySelectorAll('.st-fig')[Math.floor(l[0] / CELLS)], q = fig?.getBoundingClientRect(), at = this.spot ?? spot; if (!q || !at) return null
      const x = f.left + (q.left + at.x * q.width) * this.z, y = f.top + (q.top + at.y * q.height) * this.z; return { left: x - 18, right: x + 18, top: y - 18, bottom: y + 18 }
    }
    const all = this.map.rects(...l).map((q) => ({ left: f.left + q.left, right: f.left + q.right, top: f.top + q.top, bottom: f.top + q.bottom })).filter((q) => q.right > h.left + 1 && q.left < h.right - 1); if (!all.length) return null
    const col = (q: { left: number }) => Math.floor((q.left - h.left + 2) / (h.width / this.cols)), end = col(all[all.length - 1]!), here = all.filter((q) => col(q) === end)
    return { left: Math.min(...here.map((q) => q.left)), right: Math.max(...here.map((q) => q.right)), top: Math.min(...here.map((q) => q.top)), bottom: Math.max(...here.map((q) => q.bottom)) }
  }
  /** The first character on a page of this section. The engine's own answer overshoots in verse. */
  private edge(col: number): number {
    const t = this.map!, size = this.el.size, r = t.doc.createRange()
    const from = (i: number, k: number): number => { // column of the next visible character, or beyond the end
      for (; i < t.nodes.length; i++, k = 0) {
        const d = t.nodes[i]!.data
        for (; k < d.length; k++) if (!/\s/.test(d[k]!)) { r.setStart(t.nodes[i]!, k); r.setEnd(t.nodes[i]!, k + 1); const q = r.getClientRects()[0]; if (q && q.height) return Math.floor((q.left + 1) / size) }
      }
      return Infinity
    }
    let lo = 0, hi = t.nodes.length
    while (lo < hi) { const m = (lo + hi) >> 1; if (from(m, 0) < col) lo = m + 1; else hi = m }
    if (!lo) return 0
    const i = lo - 1; let x = 0, y = t.nodes[i]!.data.length
    while (x < y) { const m = (x + y) >> 1; if (from(i, m) < col) x = m + 1; else y = m }
    return t.at[i]! + x
  }
  get atStart() { return !this.el || this.el.atStart }
  /** Goes to the next or previous page and resolves as soon as it can be seen. */
  async turn(dir: 1 | -1, smooth = false): Promise<void> {
    if (!this.el || this.turning) return
    if (this.guide) this.onward = dir
    this.flat()
    this.el.toggleAttribute('animated', smooth)
    // Some books leave empty pages between parts. Step over them.
    for (let i = 0; i < 4 && !(dir < 0 ? this.el.atStart : this.el.atEnd); i++) {
      this.turning = dir
      const seen = new Promise<void>((ok) => { this.waiters.push(ok); setTimeout(ok, 3000) })
      const settled = (dir > 0 ? this.el.next() : this.el.prev()).finally(() => { this.turning = 0 })
      await seen
      if (!this.blank || this.dead) return
      await settled
    }
  }
  /** Moves the pages themselves with the finger, then on to the next page or back again. */
  slide(dir: 1 | -1): Drag | null {
    const el = this.el; if (!el || this.turning || this.zoomed || el.scrollProp !== 'scrollLeft' || el.getAttribute('dir') === 'rtl') return null
    let from: number | null = null, gone = 0, over = false; const size = el.size
    return {
      move: (x) => { if (over) return; from ??= x; const want = Math.max(0, (from - x) * dir) * size; el.scrollBy((want - gone) * dir, 0); gone = Math.min(size, want) },
      end: (go) => {
        if (over) return; over = true; el.setAttribute('animated', '')
        this.turning = go ? dir : 0
        const off = () => { if (!go) return; this.turning = 0; if (this.blank && !this.dead) void this.turn(dir) }
        if (go) { let t = 0; const once = () => { clearTimeout(t); setTimeout(off) }; this.waiters.push(once); t = window.setTimeout(() => { this.waiters = this.waiters.filter((w) => w !== once); off() }, 3000) }
        el.snap(go ? dir * 2 : (-gone / size) * dir, 0)
      },
    }
  }
  get busy() { return this.turning !== 0 }
  async goTo(at: number) {
    this.onward = 0; this.flat()
    at = Math.max(0, Math.min(this.chars - 1, at))
    let i = this.sizes.length - 1; while (i > 0 && (this.base[i]! > at || !this.sizes[i])) i--
    await this.el.goTo({ index: i, anchor: (doc: Document) => { const t = this.map?.doc === doc ? this.map : new TextMap(doc), s = t.text(0, t.length); let x = at - this.base[i]!
      if (x <= 0) return 0
      while (x < s.length - 1 && /\s/.test(s[x]!)) x++ // a space at a page break belongs to the page before
      return t.range(x, x + 1) } })
  }
}

/** Finds where some words are in another copy of a book. Looks near where they should be first, then further away. */
export async function placeIn(b: { id: string; sections: number[]; chars: number }, get: () => Promise<Blob>, list: { quote: string; before: string; after: string; near: number }[]): Promise<(Span | null)[]> {
  await findIn(b, get, '\u0000\u0000', () => true, 1); const parts = read.get(b.id) ?? []
  return list.map(({ quote, before, after, near }) => {
    if (squash(quote).length < 8) return null
    // Other editions use other quotation marks and dashes, so those don't count
    const same = (s: string) => plain(s).replace(/[–—]/g, '-'), q = same(quote), pre = same(before), post = same(after), short = q.length > 90 ? squash(q).split(' ').slice(0, 9).join(' ') : ''
    for (const p of [...parts].sort((x, y) => away(x, near) - away(y, near))) {
      const t = same(p.text), hit = findQuote(t, q, pre, post, near - p.at) ?? (short ? findQuote(t, short, pre, '', near - p.at) : null)
      if (hit) { const a = p.at + hit[0], z = short && hit[1] - hit[0] < q.length * 0.6 ? Math.min(p.at + p.text.length, a + quote.length) : p.at + hit[1]; if (z <= b.chars) return [a, z] }
    }
    return null
  })
}
const away = (p: { at: number; text: string }, near: number) => (near < p.at ? p.at - near : near > p.at + p.text.length ? near - p.at - p.text.length : 0)
/** The picture a moment is pinned to, for showing it away from the book. */
export async function pictureAt(file: Blob, section: number, start: number): Promise<Blob | null> {
  const book = await openEpub(file)
  try { const s = book.sections[section], src = (await s.createDocument()).querySelectorAll('.st-pic img')[Math.floor(start / CELLS)]?.getAttribute('src'); return src ? await book.loadBlob(decodeURI(s.resolveHref(src)), 'image/jpeg') : null } finally { book.destroy?.() }
}

// ---- looking inside books that aren't open
/** A page of links, such as the book's own list of chapters. Finding words there only gets in the way. */
const listing = (d: Document) => { let n = 0; for (const a of d.querySelectorAll('a[href]')) n += a.textContent!.trim().length; return n > (d.body?.textContent?.replace(/\s+/g, ' ').length ?? 0) / 2 }
const read = new Map<string, { at: number; text: string }[]>()
/** Finds words inside a book on the shelf. The text of the last few books is kept, so typing on is quick. */
export async function findIn(b: { id: string; sections: number[]; chars: number }, get: () => Promise<Blob>, words: string, go: () => boolean, max: number): Promise<Found[]> {
  let parts = read.get(b.id)
  if (!parts) {
    const book = await openEpub(await get()); parts = []; let at = 0
    try {
      for (const [i, n] of b.sections.entries()) {
        if (n && at < b.chars) { try { const d: Document = await book.sections[i].createDocument(); if (!listing(d)) { const m = new TextMap(d); parts.push({ at, text: m.text(0, m.length) }) } } catch { /* a broken part */ } }
        at += n; if (i % 6 === 5) await new Promise((ok) => setTimeout(ok)); if (!go()) return []
      }
    } finally { book.destroy?.() }
    if (read.size > 11) read.delete(read.keys().next().value!)
  } else read.delete(b.id)
  read.set(b.id, parts)
  const out: Found[] = []
  for (const p of parts) { if (out.length >= max) break; out.push(...findAll(p.text, words, max - out.length).map((f) => ({ ...f, at: f.at + p.at })).filter((f) => f.at < b.chars)) }
  return out
}
/** A line from the pages already read, never from the ones to come. The same `n` gives the same line. */
export async function lineIn(b: { sections: number[]; start: number; far: number }, get: () => Promise<Blob>, n: number): Promise<{ at: number; length: number; text: string } | null> {
  const parts: [index: number, at: number][] = []; let at = 0; for (const [i, size] of b.sections.entries()) { if (size > 1200 && at < b.far - 1200 && at + size > b.start) parts.push([i, at]); at += size }
  if (!parts.length) return null
  const book = await openEpub(await get())
  try {
    let best: Sentence | null = null
    for (let k = 0; k < Math.min(6, parts.length); k++) {
      const [i, o] = parts[(n * 5 + k) % parts.length]!, d: Document = await book.sections[i].createDocument(); if (listing(d)) continue
      const m = new TextMap(d), found = linesIn(m.text(0, Math.min(m.length, b.far - o))).filter((l) => o + l.at >= b.start), good = found.filter((l) => l.worth > 3).slice(0, 8)
      if (good.length) { const l = good[n % good.length]!; return { at: o + l.at, length: l.length, text: l.text } }
      if (found[0] && found[0].worth > (best?.worth ?? 0)) best = { ...found[0], at: o + found[0].at }
    }
    if (best) return { at: best.at, length: best.length, text: best.text }
    return null
  } finally { book.destroy?.() }
}
