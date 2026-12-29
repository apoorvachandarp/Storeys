// The only file that knows about foliate-js. Everything outside talks in character positions
// ("offsets") counted from the start of the book, so another engine could replace it.
import { BlobReader, BlobWriter, TextWriter, ZipReader, configure } from '@zip.js/zip.js'
// @ts-ignore no types
import { EPUB } from '../vendor/foliate-js/epub.js'
// @ts-ignore no types
import '../vendor/foliate-js/paginator.js'
// @ts-ignore no types
import { Overlayer } from '../vendor/foliate-js/overlayer.js'
import { faceCss, faceOf, family } from './fonts'
import { findAll, findQuote, namesIn, sentenceAt, squash, type Chapter, type Found, type Moment, type Span } from './core'

configure({ useWebWorkers: false })
type Any = any

export class BookError extends Error {}

async function openEpub(file: Blob): Promise<Any> {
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
const name = (x: Any): string => !x ? '' : typeof x === 'string' ? x : Array.isArray(x) ? x.map(name).filter(Boolean).join(', ') : x.name ? name(x.name) : String(Object.values(x)[0] ?? '')

/** Reads through a new book once: its title, length, chapters and where the story starts and ends. */
export async function measure(file: Blob, progress?: (f: number) => void): Promise<Measured> {
  const book = await openEpub(file)
  if (book.rendition?.layout === 'pre-paginated') throw new BookError('This is a fixed-layout book, like a comic. Those aren’t supported yet.')
  const toc: { label: string; index: number; anchor: Any }[] = []
  const walk = (items: Any[] | undefined, depth: number) => { for (const t of items ?? []) { try { const r = t.href && book.resolveHref(t.href); if (r && r.index >= 0) toc.push({ label: squash(t.label ?? ''), ...r }) } catch { /* a broken entry */ } if (depth < 1) walk(t.subitems, depth + 1) } }
  walk(book.toc, 0)
  const sections: number[] = [], chapters: Chapter[] = []
  let chars = 0, words = 0, start = 0, end = Infinity, scan = false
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
    chars += m.length; sections.push(m.length)
    progress?.((i + 1) / book.sections.length)
    if (i % 8 === 7) await new Promise((ok) => setTimeout(ok))
  }
  if (scan && words < 150) throw new BookError('This file only has a few pictures of the book, not its words. Look for another copy, such as one from Project Gutenberg or Standard Ebooks.')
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
export type Align = 'justify' | 'start' | 'center' | 'end' | 'book'
export interface Page { start: number; end: number; turned: boolean; last: boolean }
export interface Drag { /** where the finger is, 0 to 1 across the page */ move(x: number): void; end(go: boolean): void }
export interface Handlers {
  page(p: Page): void
  tap(x: number, w: number): void
  swipe(dir: 1 | -1): void
  /** A finger starts pulling the page. Returns null if there is nothing to pull. */
  drag(dir: 1 | -1): Drag | null
  hold(s: Span, word: string): void
  sentence(s: Span): boolean
  moment(id: string): void
  link(offset: number): void
  web(url: string): void
}

export class Reader {
  private book: Any; private el: Any; private map: TextMap | null = null; private index = -1; private base: number[] = []
  private moments: Moment[] = []; private pick: Span | null = null; private look!: Look & { gap: string }; private sizes: number[] = []; private chars = 1; private lang = 'en'; private chapters: Chapter[] = []
  private turning = 0; private waiters: (() => void)[] = []; private dead = false; private blank = false
  now: Page = { start: 0, end: 0, turned: false, last: false }
  constructor(private host: HTMLElement, private on: Handlers) {
    this.gestures(host.closest<HTMLElement>('[data-page]') ?? host, host.parentElement ?? host)
  }
  async open(file: Blob, info: { sections: number[]; chars: number; lang: string; chapters: Chapter[] }, look: Look, moments: Moment[], at: number) {
    this.book = await openEpub(file)
    if (this.dead) return
    this.sizes = info.sections; this.chars = info.chars; this.lang = info.lang; this.chapters = info.chapters; this.look = this.fit(look); this.moments = moments
    let sum = 0; this.base = info.sections.map((n) => (sum += n) - n)
    const el = (this.el = document.createElement('foliate-paginator') as Any)
    el.setAttribute('margin', '14px'); el.setAttribute('gap', this.look.gap); el.setAttribute('max-inline-size', '720px')
    el.addEventListener('load', (e: Any) => this.loaded(e.detail.doc, e.detail.index))
    el.addEventListener('create-overlayer', (e: Any) => { const o = new Overlayer(); e.detail.attach(o); this.paint(o) })
    el.addEventListener('relocate', (e: Any) => this.moved(e.detail))
    const glass = document.createElement('div'); glass.className = 'fill'; glass.setAttribute('aria-hidden', 'true'); glass.style.touchAction = 'none'
    el.open(this.book); this.host.append(el, glass); el.setStyles(this.css())
    await this.goTo(at)
    if (this.blank && !this.dead) { while (this.turning) await new Promise((ok) => setTimeout(ok, 16)); await this.turn(1) } // never open on an empty page
  }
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
       .st-end{white-space:nowrap}
       .st-mark{display:inline-block;width:22px;height:22px;margin:0 1px 0 4px;border-radius:50%;background:${l.line}!important;vertical-align:-4px;line-height:0;text-indent:0}`,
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
    const t = this.map!
    if (squash(t.text(m.start, m.end)) === squash(m.quote)) return [m.start, m.end]
    return findQuote(t.text(0, t.length), m.quote, m.before, m.after, m.start)
  }
  /** Puts the small play button after the last word of each moment. The book's own text is not changed. */
  private marks() {
    const doc = this.map!.doc
    for (const m of doc.querySelectorAll('.st-mark')) m.remove()
    for (const s of doc.querySelectorAll('.st-end')) { const p = s.parentNode!; s.replaceWith(...s.childNodes); p.normalize() }
    this.map = new TextMap(doc)
    for (const m of this.moments.filter((x) => x.kind !== 'mark' && this.inSection(x))) {
      const at = this.place(m); if (!at) continue
      const r = this.map.range(at[1] - 1, at[1]), n = r.endContainer as Text, cut = r.endOffset
      const tail = n.data.slice(0, cut).search(/\S+\s*$/), word = cut - tail > 16 ? cut - 1 : tail, /* Chinese and Japanese have no spaces */ a = doc.createRange(), box = doc.createElement('span'), b = doc.createElement('span')
      box.className = 'st-end'; b.className = 'st-mark'; b.dataset.m = m.id
      b.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22" fill="#fff"><path d="${m.kind === 'voice' ? 'M8 5.5l8 5.5-8 5.5z' : 'M6 6.5h10v2H6zM6 10h10v2H6zM6 13.5h6v2H6z'}"/></svg>`
      a.setStart(n, Math.max(0, word)); a.setEnd(n, cut); a.surroundContents(box); box.append(b)
      this.map = new TextMap(doc)
    }
  }
  private overlay() { return this.el?.getContents()[0]?.overlayer }
  private paint(o = this.overlay()) {
    if (!o || !this.map) return
    const map = this.map, spots = (mark: boolean) => this.moments.filter((x) => (x.kind === 'mark') === mark && this.inSection(x)).map((x) => this.place(x)).filter((x): x is Span => !!x), own = spots(false), kept = spots(true)
    const cuts = [...new Set(own.flat())].sort((a, b) => a - b), color = this.look.line, size = this.look.size
    o.add('lines', map.range(0, 1), () => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('fill', color)
      for (const p of kept) g.append(this.pen(map, p))
      const bar = (x: number, y: number, w: number, h: number) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries({ x, y, width: w, height: h })) r.setAttribute(k, String(v)); g.append(r) }
      cuts.slice(0, -1).forEach((a, i) => {
        const b = cuts[i + 1]!, n = own.filter(([x, y]) => x <= a && y >= b).length
        if (n) for (const r of map.rects(a, b)) { const y = r.height > size * 2.1 ? r.bottom - size * 0.3 : (r.top + r.bottom) / 2 + size * 0.5; if (n > 1) { bar(r.left, y, r.width, 2); bar(r.left, y + 4, r.width, 2) } else bar(r.left, y, r.width, 3) }
      })
      return g
    })
    this.showPick()
  }
  /** Marks the chosen words. Drawn like a highlighter pen, so the letters stay sharp on light and dark pages. */
  private showPick() {
    const o = this.overlay(), p = this.pick && this.local(this.pick), map = this.map; if (!o || !map) return
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(this.look.bg.slice(i, i + 2), 16)) as [number, number, number]
    o.element.style.mixBlendMode = r + g + b < 380 ? 'lighten' : 'multiply'
    o.remove('pick'); if (!p) return
    o.add('pick', map.range(...p), () => this.pen(map, p))
  }
  private pen(map: TextMap, p: Span) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'g'), size = this.look.size; box.setAttribute('fill', this.look.hi)
    for (const q of map.rects(...p)) { const h = Math.max(size * 1.42, q.height > size * 2.1 ? q.height * 0.8 : 0), e = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries({ x: q.left - 1, y: (q.top + q.bottom) / 2 - h / 2, width: q.width + 2, height: h })) e.setAttribute(k, String(v)); box.append(e) }
    return box
  }
  private local([a, b]: Span): Span | null { const o = this.base[this.index] ?? 0, n = this.sizes[this.index] ?? 0; return a < o + n && b > o ? [Math.max(0, a - o), Math.min(n, b - o)] : null }
  setPick(p: Span | null) { this.pick = p; this.showPick() }
  setMoments(m: Moment[]) { this.moments = m; if (this.map) { this.marks(); this.paint() } }
  setLook(l: Look) { const gap = this.look?.gap; this.look = this.fit(l); const wide = this.el && gap !== this.look.gap; if (wide) this.el.setAttribute('gap', this.look.gap); this.el?.setStyles(this.css()); if (wide) this.el.render(); this.big(); if (this.map) this.paint() }
  /** What a passage says, with a little of the text either side for finding it again. */
  passage([a, b]: Span) {
    const p = this.local([a, b]); if (!p || !this.map) return null
    const [x, y] = p, t = this.map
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
      if (t === undefined) { try { const m = new TextMap(await this.book.sections[i].createDocument()); t = m.text(0, m.length) } catch { t = '' } this.texts.set(i, t) }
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
      const el = t.doc.elementFromPoint(x, y + d); if (!el || el === t.doc.body || el === t.doc.documentElement) continue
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
    const frame = () => (this.map?.doc.defaultView?.frameElement as HTMLElement | null)?.getBoundingClientRect()
    const near = (x: number, y: number) => { const f = frame(); return f ? this.sentenceNear(x - f.left, y - f.top) : null }
    /** For holding: a finger beside a short line or between paragraphs still means the nearest sentence. */
    const closest = (x: number, y: number) => { const l = target.getBoundingClientRect().left + 44; for (const d of [0, 18, -18, 36, -36, 60, -60]) for (const at of [x, (x + l) / 2, l]) { const s = near(at, y + d); if (s) return s } return null }
    let id: number | null = null /* iOS uses negative ids too */, x0 = 0, y0 = 0, held = false, timer = 0, drag: Drag | null = null, asked = false, dir: 1 | -1 = 1, px = 0, pt = 0, speed = 0
    const end = () => { clearTimeout(timer); id = null }
    target.addEventListener('pointerdown', (e) => {
      if (!ours(e)) return
      if (!e.isPrimary) { end(); drag?.end(false); drag = null; return }
      id = e.pointerId; x0 = px = e.clientX; y0 = e.clientY; pt = e.timeStamp; speed = 0; held = asked = false; drag = null; clearTimeout(timer)
      timer = window.setTimeout(() => { const s = closest(x0, y0); if (id !== null && s) { held = true; const o = this.base[this.index] ?? 0; const f = frame(), at = f && this.charNear(x0 - f.left, y0 - f.top); this.on.hold([o + s[0], o + s[1]], typeof at === 'number' ? this.wordAt(at) : '') } }, 420)
    })
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || held) return
      const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.hypot(dx, dy) > 10) clearTimeout(timer)
      if (e.timeStamp > pt) { speed = speed * 0.4 + ((e.clientX - px) / (e.timeStamp - pt)) * 0.6; px = e.clientX; pt = e.timeStamp }
      if (!asked && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { asked = true; dir = dx < 0 ? 1 : -1; drag = this.on.drag(dir) }
      const h = target.getBoundingClientRect(); drag?.move((e.clientX - h.left) / h.width)
    })
    target.addEventListener('pointercancel', (e) => { if (e.pointerId !== id) return; end(); drag?.end(false); drag = null })
    target.addEventListener('contextmenu', (e) => { if (ours(e)) e.preventDefault() })
    target.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return
      end(); if (held) return
      const dx = e.clientX - x0, dy = e.clientY - y0, along = dx * -dir, fast = speed * -dir
      if (drag) { drag.end(fast > 0.25 || (along > 60 && fast > -0.25)); drag = null; return }
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) return this.on.swipe(dx < 0 ? 1 : -1)
      if (Math.hypot(dx, dy) > 14) return
      const f = frame(), t = f && this.map!.doc.elementFromPoint(e.clientX - f.left, e.clientY - f.top), mark = t?.closest('.st-mark') as HTMLElement | null
      if (mark) return this.on.moment(mark.dataset.m!)
      const a = t?.closest('a[href]')
      if (a) return void this.follow(a.getAttribute('href')!)
      const s = near(e.clientX, e.clientY), o = this.base[this.index] ?? 0
      if (s && this.on.sentence([o + s[0], o + s[1]])) return
      const m = s && this.momentAt(s[0]); if (m) return this.on.moment(m.id)
      const h = this.host.getBoundingClientRect(); this.on.tap(e.clientX - h.left, h.width)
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
    this.now = { start: a, end, turned: this.turning > 0 && reason !== 'anchor', last: end >= this.chars - 1 }
    this.waiters.splice(0).forEach((f) => f())
    this.on.page(this.now)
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
    const el = this.el; if (!el || this.turning || el.scrollProp !== 'scrollLeft' || el.getAttribute('dir') === 'rtl') return null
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
    at = Math.max(0, Math.min(this.chars - 1, at))
    let i = this.sizes.length - 1; while (i > 0 && (this.base[i]! > at || !this.sizes[i])) i--
    await this.el.goTo({ index: i, anchor: (doc: Document) => { const t = this.map?.doc === doc ? this.map : new TextMap(doc), s = t.text(0, t.length); let x = at - this.base[i]!
      if (x <= 0) return 0
      while (x < s.length - 1 && /\s/.test(s[x]!)) x++ // a space at a page break belongs to the page before
      return t.range(x, x + 1) } })
  }
}
