// Turns PDFs and picture books into EPUBs of our own, once, when they are added. The rest of the app only knows EPUBs.
import { BlobReader, BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js'
import { CELL, CELLS, squash } from './core'
import { BookError, name, openEpub } from './engine'
import { blocksOf, esc, garbled, linesOf, wordCount, type Bit, type Fig, type TextPage } from './pdftext'

type Any = any
type Progress = (f: number) => void
interface Mark { label: string; id: string }
const GROUP = 6 // pictures in one section: enough to turn smoothly, few enough for the phone's memory
const breathe = () => new Promise((ok) => setTimeout(ok))

/** A mark of the file itself: its size and its two ends. */
export async function printOf(file: Blob): Promise<string> {
  const n = 262144, data = await new Blob([String(file.size), file.slice(0, n), file.slice(Math.max(0, file.size - n))]).arrayBuffer()
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const isPdf = async (file: Blob) => (await file.slice(0, 1024).text()).includes('%PDF-')

/** Collects pages and writes them as an EPUB. */
class Maker {
  private zip = new ZipWriter(new BlobWriter('application/epub+zip'), { level: 6 })
  private items: string[] = []; private spine: string[] = []; private toc: string[] = []; private group: string[] = []; private marks: Mark[] = []; private n = 0
  pictures = 0
  async image(b: Blob): Promise<string> { const type = b.type || 'image/jpeg', src = `i${++this.n}.${type.split('/')[1]!.replace('jpeg', 'jpg').replace('svg+xml', 'svg')}`; await this.zip.add(src, new BlobReader(b), { level: 0 }); this.items.push(`<item id="i${this.n}" href="${src}" media-type="${type}"/>`); return src }
  async picture(b: Blob, w: number, h: number, chapter?: string) {
    const id = `p${this.n}`, src = await this.image(b); if (chapter) this.marks.push({ label: chapter, id })
    // No spaces between the parts: every character here is a place in the book
    this.group.push(`<div class="st-pic" id="${id}"><div class="st-fig" style="aspect-ratio:${w}/${h};--r:${(w / h).toFixed(4)}"><img src="${src}" alt=""/></div><span class="st-cells">${CELL.repeat(CELLS)}</span></div>`)
    this.pictures++; if (this.group.length >= GROUP) await this.flush()
  }
  async text(html: string, marks: Mark[]) { await this.flush(); await this.section(html, marks) }
  private async flush() { if (this.group.length) { const g = this.group.join(''), m = this.marks; this.group = []; this.marks = []; await this.section(g, m) } }
  private async section(html: string, marks: Mark[]) {
    const id = `s${this.spine.length + 1}`; this.spine.push(`<itemref idref="${id}"/>`); this.items.push(`<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`)
    for (const m of marks) this.toc.push(`<li><a href="${id}.xhtml#${m.id}">${esc(m.label)}</a></li>`)
    await this.zip.add(`${id}.xhtml`, new TextReader(`<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title></title></head><body>${html}</body></html>`))
  }
  async done(title: string, author: string, lang: string): Promise<Blob> {
    await this.flush()
    await this.zip.add('META-INF/container.xml', new TextReader('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'))
    await this.zip.add('nav.xhtml', new TextReader(`<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title></title></head><body><nav epub:type="toc"><ol>${this.toc.join('') || '<li><a href="s1.xhtml">Beginning</a></li>'}</ol></nav></body></html>`))
    await this.zip.add('book.opf', new TextReader(`<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:storeys:made</dc:identifier><dc:title>${esc(title)}</dc:title>${author ? `<dc:creator>${esc(author)}</dc:creator>` : ''}<dc:language>${esc(lang || 'en')}</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${this.items.join('')}</manifest><spine>${this.spine.join('')}</spine></package>`))
    return this.zip.close()
  }
}
/** Files often carry their old file name as a title. */
const tidy = (t: string) => { t = squash(t); if (/^(untitled|unknown|document\d*|title|microsoft (word|powerpoint) - .*)$/i.test(t) || /\.(docx?|pptx?|indd|qxd|pdf|tex|dvi|rtf)$/i.test(t)) return ''; return /\s/.test(t) ? t : squash(t.replace(/_+/g, ' ')) }

// ---- comics and other books made of pictures
const sizeOf = async (b: Blob) => { const url = URL.createObjectURL(b), i = new Image(); try { i.src = url; await i.decode(); return { w: i.naturalWidth, h: i.naturalHeight, tiny: thumb(i) } } catch { return null } finally { URL.revokeObjectURL(url) } }
const thumb = (i: HTMLImageElement) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0, 16, 16); return g.getImageData(0, 0, 16, 16).data }
const alike = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.reduce((s, v, i) => s + Math.abs(v - b[i]!), 0) / a.length < 9

export async function fromPictures(file: Blob, progress: Progress): Promise<Blob> {
  const book = await openEpub(file), out = new Maker(), labels = new Map<number, string>()
  const walk = (items: Any[] | undefined) => { for (const t of items ?? []) { try { const i = t.href && book.resolveHref(t.href)?.index; if (i >= 0 && !labels.has(i)) labels.set(i, squash(t.label ?? '')) } catch { /* a broken entry */ } walk(t.subitems) } }
  walk(book.toc)
  let first: { tiny: Uint8ClampedArray; blob: Blob; w: number; h: number; label?: string } | null = null, waiting = false
  for (const [i, s] of book.sections.entries()) {
    if (s.linear === 'no') continue
    let doc: Document; try { doc = await s.createDocument() } catch { continue }
    let label = labels.get(i)
    for (const el of doc.querySelectorAll('img,image')) {
      const src = el.getAttribute('src') ?? el.getAttribute('href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (!src || /^(data|https?):/i.test(src)) continue
      let raw: Blob | null = null; try { const path = decodeURI(s.resolveHref(src)); raw = await book.loadBlob(path, book.resources?.manifest?.find((m: Any) => m.href === path)?.mediaType ?? 'image/jpeg') } catch { /* missing */ }
      const z = raw && (await sizeOf(raw)); if (!raw || !z || z.w < 120 || z.h < 120) continue // ornaments
      // The cover is usually a second copy of the first page. Show it once.
      if (waiting && first) { waiting = false; if (!alike(first.tiny, z.tiny)) await out.picture(first.blob, first.w, first.h, first.label); else label ||= first.label }
      if (!first) { first = { ...z, blob: raw, label }; waiting = true } else await out.picture(raw, z.w, z.h, label)
      label = undefined
    }
    const words = squash(doc.body?.textContent ?? '')
    if (wordCount(words) >= 12) {
      if (waiting && first) { waiting = false; await out.picture(first.blob, first.w, first.h, first.label) }
      const ps = [...doc.body.querySelectorAll('p,h1,h2,h3,h4,li,blockquote')].filter((e) => !e.querySelector('p,li') && squash(e.textContent ?? '')), id = `t${i}`
      await out.text(`<div id="${id}">${ps.length ? ps.map((e) => { const t = /^h\d$/i.test(e.tagName) ? 'h2' : 'p'; return `<${t}>${esc(squash(e.textContent!))}</${t}>` }).join('') : `<p>${esc(words)}</p>`}</div>`, label ? [{ label, id }] : [])
    }
    progress((i + 1) / book.sections.length); await breathe()
  }
  if (waiting && first) await out.picture(first.blob, first.w, first.h, first.label)
  if (!out.pictures) throw new BookError('This is a fixed-layout book without pictures that can be shown. Those aren’t supported yet.')
  const m = book.metadata ?? {}, lang = Array.isArray(m.language) ? m.language[0] : m.language
  return out.done(tidy(name(m.title)), squash(name(m.author)), lang)
}

// ---- PDF
type M = [number, number, number, number, number, number]
const times = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
interface Box { x: number; y: number; w: number; h: number }
/** Where a page puts its pictures, and how much it draws with lines. */
function drawn(ops: Any, OPS: Any, view: Any): { boxes: Box[]; paths: number } {
  let m: M = [1, 0, 0, 1, 0, 0], paths = 0; const stack: M[] = [], boxes: Box[] = []
  ops.fnArray.forEach((f: number, i: number) => {
    const a = ops.argsArray[i]
    if (f === OPS.save) stack.push(m); else if (f === OPS.restore) m = stack.pop() ?? m
    else if (f === OPS.transform) m = times(m, a as M)
    else if (f === OPS.paintFormXObjectBegin) { stack.push(m); if (a?.[0]) m = times(m, [...a[0]] as M) } else if (f === OPS.paintFormXObjectEnd) m = stack.pop() ?? m
    else if (f === OPS.constructPath) paths++
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject) {
      const p = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => view.convertToViewportPoint(m[0] * x! + m[2] * y! + m[4], m[1] * x! + m[3] * y! + m[5]) as [number, number])
      const x = Math.max(0, Math.min(...p.map((q) => q[0]))), y = Math.max(0, Math.min(...p.map((q) => q[1]))); boxes.push({ x, y, w: Math.min(view.width, Math.max(...p.map((q) => q[0]))) - x, h: Math.min(view.height, Math.max(...p.map((q) => q[1]))) - y })
    }
  })
  return { boxes: boxes.filter((b) => b.w > 0 && b.h > 0), paths }
}
/** Pictures cut into strips by the program that made the file become one again. */
function joined(boxes: Box[]): Box[] {
  const out: Box[] = []
  for (let b of boxes) {
    for (let i = 0; i < out.length; i++) { const o = out[i]!; if (b.x <= o.x + o.w + 3 && o.x <= b.x + b.w + 3 && b.y <= o.y + o.h + 3 && o.y <= b.y + b.h + 3) { const x = Math.min(o.x, b.x), y = Math.min(o.y, b.y); b = { x, y, w: Math.max(o.x + o.w, b.x + b.w) - x, h: Math.max(o.y + o.h, b.y + b.h) - y }; out.splice(i, 1); i = -1 } }
    out.push(b)
  }
  return out
}
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0

export async function fromPdf(file: Blob, progress: Progress): Promise<Blob> {
  const lib: Any = await import('pdfjs-dist'), at = (p: string) => new URL(`pdf/${p}`, document.baseURI).href
  lib.GlobalWorkerOptions.workerSrc = at('worker.js')
  const range = new lib.PDFDataRangeTransport(file.size, null)
  range.requestDataRange = (a: number, b: number) => void file.slice(a, b).arrayBuffer().then((d) => range.onDataRange(a, new Uint8Array(d)))
  const task = lib.getDocument({ range, disableStream: true, disableAutoFetch: true, cMapUrl: at('cmaps/'), cMapPacked: true, standardFontDataUrl: at('standard_fonts/'), wasmUrl: at('wasm/'), isEvalSupported: false, enableXfa: false, verbosity: 0 })
  try {
    let pdf: Any
    try { pdf = await task.promise } catch (e) { console.error(e); throw new BookError((e as Any)?.name === 'PasswordException' ? 'This PDF is locked with a password. Save a copy without one, then add that.' : 'This PDF is damaged and can’t be opened.') }
    // First look: what each page is made of
    interface Seen extends TextPage { boxes: Box[]; paths: number; words: number; /** words in full lines, as prose has and speech balloons don't */ prose: number; bad: boolean; cover: number }
    const seen: Seen[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), view = page.getViewport({ scale: 1 }), bits: Bit[] = []; let boxes: Box[] = [], paths = 0
      try {
        const ops = await page.getOperatorList(); ({ boxes, paths } = drawn(ops, lib.OPS, view))
        const fonts = new Map<string, string>(), face = (id: string) => { let f = fonts.get(id); if (f === undefined) { try { f = String(page.commonObjs.get(id)?.name ?? '') } catch { f = '' } fonts.set(id, f) } return f }
        for (const t of (await page.getTextContent()).items) {
          if (typeof t.str !== 'string' || !t.str) continue
          const [a, b, , , x, y] = lib.Util.transform(view.transform, t.transform) as M; if (Math.abs(b) > Math.abs(a) * 0.3) continue // sideways notes in the margin
          const f = face(t.fontName); bits.push({ s: t.str.replace(/[\u0000\u00ad]/g, ''), x, y, w: t.width, size: Math.hypot(t.transform[2], t.transform[3]) || t.height, bold: /bold|black|heavy|semibd/i.test(f), italic: /ital|obliq/i.test(f) })
        }
      } catch (e) { console.warn('page', n, e) }
      const text = bits.map((b) => b.s).join(' '), all = joined(boxes)
      const here = { page: n, w: view.width, h: view.height, bits, figs: [] }
      seen.push({ ...here, boxes: all, paths, prose: linesOf(here).map((l) => wordCount(l.text)).filter((k) => k >= 6).reduce((a, k) => a + k, 0), words: wordCount(text), bad: garbled(text), cover: Math.max(0, ...all.map((b) => (b.w * b.h) / (view.width * view.height))) })
      page.cleanup(); progress((n / pdf.numPages) * 0.5); if (n % 8 === 0) await breathe()
    }
    // A scan can carry its words behind the picture. Those are worth having for a book, but not for a comic.
    const scans = seen.filter((p) => p.cover > 0.65), sum = (k: 'words' | 'prose') => scans.reduce((a, p) => a + p[k], 0), wordy = sum('words') > scans.length * 40 && sum('prose') > sum('words') * 0.55
    // Letter sizes in a scan are guesses and jump about, so small differences mean nothing
    if (wordy) for (const p of scans) { const m = middle(p.bits.filter((b) => b.s.trim()).map((b) => b.size)); for (const b of p.bits) if (b.size > m * 0.6 && b.size < m * 1.6) b.size = m }
    const slides = middle(seen.map((p) => p.w / p.h)) > 1.15 && middle(seen.map((p) => p.words)) < 180
    const asPicture = (p: Seen) => slides || p.bad || (p.cover > 0.65 && (!wordy || p.words < 20)) || (p.words < 40 && p.cover <= 0.65 && (p.cover > 0.12 || p.paths > 20))
    const blank = (p: Seen) => !p.words && !p.boxes.length && !p.paths
    let empty = false
    /** Draws a page, or part of it, as a picture. */
    const draw = async (p: Seen, box: Box | null, wide: number, tall = 2200): Promise<Blob> => {
      const page = await pdf.getPage(p.page), b = box ?? { x: 0, y: 0, w: p.w, h: p.h }, scale = Math.min(wide / b.w, tall / b.h, box ? 3 : 8), c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(b.w * scale)); c.height = Math.max(1, Math.round(b.h * scale))
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
      await page.render({ canvas: c, canvasContext: g, viewport: page.getViewport({ scale, offsetX: -b.x * scale, offsetY: -b.y * scale }) }).promise
      const t = document.createElement('canvas'); t.width = t.height = 16; const tg = t.getContext('2d')!; tg.drawImage(c, 0, 0, 16, 16); const d = tg.getImageData(1, 1, 14, 14).data; empty = Math.max(...d.filter((_, i) => i % 4 === 1)) - Math.min(...d.filter((_, i) => i % 4 === 1)) < 14
      const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.76)); c.width = c.height = 0; page.cleanup()
      if (!out) throw new BookError('This PDF is too large for the phone to turn into a book.'); return out
    }
    // Chapters named by the file, or a mark every 20 pages in a long one without any
    const marks: { label: string; page: number; y: number }[] = []
    const walk = async (items: Any[] | null, depth: number) => { for (const t of items ?? []) { try { const d = typeof t.dest === 'string' ? await pdf.getDestination(t.dest) : t.dest; if (d) { const page = typeof d[0] === 'number' ? d[0] + 1 : (await pdf.getPageIndex(d[0])) + 1, p = seen[page - 1]; if (p && squash(t.title)) marks.push({ label: squash(t.title), page, y: d[1]?.name === 'XYZ' && typeof d[3] === 'number' ? p.h - d[3] : 0 }) } } catch { /* a broken entry */ } if (depth < 1) await walk(t.items, depth + 1) } }
    await walk(await pdf.getOutline().catch(() => null), 0)
    // Headings in a scan are too often misread to name chapters after
    if (!marks.length && pdf.numPages > 40 && seen.filter((p) => p.cover > 0.65 || asPicture(p)).length > seen.length / 2) for (let n = 1; n <= pdf.numPages; n += 20) marks.push({ label: `Pages ${n} to ${Math.min(pdf.numPages, n + 19)}`, page: n, y: 0 })
    const out = new Maker(); let run: Seen[] = [], left: typeof marks = [], done = 0
    const flush = async () => {
      if (!run.length) return
      const blocks = blocksOf(run), last = run[run.length - 1]!.page; run = []
      if (!marks.length) { const h = blocks.filter((b) => b.kind === 'h2'); left.push(...h.map((b) => ({ label: b.text, page: b.page, y: b.y }))) }
      let html = '', here: Mark[] = [], size = 0
      const begins = blocks.map((b) => { const m = left.filter((x) => x.page < b.page || (x.page === b.page && x.y <= b.y + 14)); left = left.filter((x) => !m.includes(x)); return m }), long = (i: number) => { let n = 0; for (let j = i; j < blocks.length && (j === i || !begins[j]!.length); j++) n += blocks[j]!.text.length; return n > 1400 }
      for (const [i, b] of blocks.entries()) {
        const starts = begins[i]!
        // A real chapter begins on a new page, and a very long stretch of text is divided too
        if (html && (starts.length ? long(i) : size > 60000)) { await out.text(html, here); html = ''; here = []; size = 0 }
        const id = `b${b.page}-${i}`; for (const m of starts) here.push({ label: m.label, id })
        html += b.kind === 'fig' ? `<figure id="${id}">${b.html}</figure>` : `<${b.kind} id="${id}">${b.html}</${b.kind}>`; size += b.text.length
      }
      if (html) await out.text(html, here); left = left.filter((m) => m.page > last)
    }
    left = [...marks].sort((a, b) => a.page - b.page || a.y - b.y)
    for (const p of seen) {
      if (asPicture(p) && !blank(p)) {
        await flush(); const here = left.filter((m) => m.page <= p.page); left = left.filter((m) => m.page > p.page)
        const image = await draw(p, null, 1300)
        if (!(empty && p.cover > 0.65 && seen.length > 8)) await out.picture(image, p.w, p.h, here[here.length - 1]?.label)
      } else if (!blank(p)) {
        if (p.cover <= 0.65) for (const b of p.boxes) if (b.w > p.w * 0.14 && b.h > p.h * 0.05) p.figs.push({ src: await out.image(await draw(p, b, 1200)), ...b } as Fig)
        run.push(p)
      }
      progress(0.5 + (++done / seen.length) * 0.5); if (done % 4 === 0) await breathe()
    }
    await flush()
    const info = (await pdf.getMetadata().catch(() => null)) as Any
    return await out.done(tidy(name(info?.metadata?.get('dc:title')) || info?.info?.Title || ''), squash(name(info?.metadata?.get('dc:creator')) || info?.info?.Author || ''), squash(name(info?.metadata?.get('dc:language'))) || info?.info?.Language || 'en')
  } finally { void task.destroy() }
}
