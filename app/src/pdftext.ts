// Turns the loose pieces of text in a PDF back into paragraphs and headings. No browser code, so it can be tested.
/** A piece of text. `x` and `y` are its left end and baseline, measured from the top left of the page. */
export interface Bit { s: string; x: number; y: number; w: number; size: number; bold?: boolean; italic?: boolean }
export interface Fig { src: string; x: number; y: number; w: number; h: number }
export interface TextPage { page: number; w: number; h: number; bits: Bit[]; figs: Fig[] }
export interface Block { kind: 'p' | 'h2' | 'h3' | 'fig'; html: string; text: string; page: number; y: number }
interface Line { bits: Bit[]; text: string; x0: number; x1: number; y: number; size: number; page: number; w: number; h: number }

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ENDS = /[.!?:;。！？…]["”’')\]]*$/, LETTER = /\p{L}/u
export const wordCount = (s: string) => (s.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length + (s.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length / 2
/** Text that can't be read: the file doesn't say which letters its shapes stand for. */
export const garbled = (s: string) => { const t = s.replace(/\s/g, ''); return t.length > 20 && (t.match(/[\u0000-\u001f\ufffd\ue000-\uf8ff]/g)?.length ?? 0) > t.length * 0.12 }
const mode = (xs: [number, number][]) => { const n = new Map<number, number>(); for (const [v, k] of xs) n.set(v, (n.get(v) ?? 0) + k); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0 }
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1] ?? 0 }

/** Pieces become lines. The file's own order is kept, because it already goes column by column. */
export function linesOf(p: TextPage): Line[] {
  const out: Line[] = []; let cur: Bit[] = [], big: Bit | null = null
  const done = () => {
    const text = cur.map((b) => b.s).join('').replace(/\s+/g, ' ').trim()
    if (text) { const real = cur.filter((b) => b.s.trim()); out.push({ bits: cur, text, x0: Math.min(...real.map((b) => b.x)), x1: Math.max(...real.map((b) => b.x + b.w)), y: real[0]!.y, size: mode(real.map((b) => [Math.round(b.size * 2) / 2, b.s.length])), page: p.page, w: p.w, h: p.h }) }
    cur = []
  }
  const usual = mode(p.bits.map((b) => [Math.round(b.size), b.s.trim().length]))
  for (const b of p.bits) {
    if (!b.s) continue
    // A large first letter belongs to the word beside it
    if (/^["“‘']?\p{Lu}$/u.test(b.s.trim()) && b.size > usual * 1.9) { done(); big = b; continue }
    const last = cur[cur.length - 1]
    // Scans give their spaces impossible widths, so a space only counts as a space
    if (last && !b.s.trim()) { if (Math.abs(b.y - last.y) <= last.size * 0.55 && !/\s$/.test(last.s)) last.s += ' '; continue }
    if (last) {
      const gap = b.x - (last.x + last.w), size = Math.max(last.size, b.size)
      if (Math.abs(b.y - last.y) > size * 0.55 || gap < -size * 1.5 || gap > size * 4) done()
      else if (gap > size * 0.17 && !/\s$/.test(last.s) && !/^\s/.test(b.s)) last.s += ' '
    }
    if (big && b.s.trim()) { cur.push({ ...b, s: big.s.trim() + b.s.trimStart() }); big = null; continue }
    if (!cur.length && !b.s.trim()) continue
    cur.push({ ...b })
  }
  done(); return out
}

/** Running titles and page numbers, which would otherwise interrupt the story on every page. */
function furniture(pages: Line[][]): Set<Line> {
  const key = (l: Line) => l.text.replace(/\d+/g, '#').toLowerCase(), seen = new Map<string, number>(), edge: Line[] = [], out = new Set<Line>()
  for (const ls of pages) {
    const here = ls.filter((l) => l.y < l.h * 0.1 || l.y > l.h * 0.9); edge.push(...here)
    for (const k of new Set(here.map(key))) seen.set(k, (seen.get(k) ?? 0) + 1)
  }
  for (const l of edge) if ((pages.length > 1 && /^[\s\-–—|.·]*(\d{1,4}|[ivxlc]{1,7})[\s\-–—|.·]*$/i.test(l.text)) || seen.get(key(l))! >= 3) out.add(l)
  return out
}

function html(bits: Bit[]) {
  let s = '', tag = ''
  for (const b of bits) {
    const t = b.s.trim() ? (b.bold ? 'b' : '') + (b.italic ? 'i' : '') : tag
    if (t !== tag) { s += [...tag].reverse().map((c) => `</${c}>`).join('') + [...t].map((c) => `<${c}>`).join(''); tag = t }
    s += esc(b.s)
  }
  return s + [...tag].reverse().map((c) => `</${c}>`).join('')
}

export function blocksOf(pages: TextPage[]): Block[] {
  const all = pages.map(linesOf), drop = furniture(all), words = new Set<string>()
  for (const ls of all) for (const l of ls) for (const w of l.text.toLowerCase().match(/[\p{L}-]+/gu) ?? []) words.add(w)
  const body = mode(all.flat().filter((l) => !drop.has(l)).map((l) => [l.size, l.text.length])) || 10
  const out: Block[] = []; let open: { kind: Block['kind']; bits: Bit[]; page: number; y: number; last: Line } | null = null
  const close = () => { if (open) { const bits = open.bits, h = open.kind !== 'p', text = bits.map((b) => b.s).join('').replace(/\s+/g, ' ').trim(); if (text) out.push({ kind: open.kind, html: h ? esc(text) : html(bits).replace(/\s+/g, ' ').trim(), text, page: open.page, y: open.y }); open = null } }
  const append = (l: Line) => {
    const bits = open!.bits, end = bits[bits.length - 1]!, tail = open!.last.text, w = tail.match(/([\p{L}]+)[-\u00ad\u2010]$/u)?.[1], next = l.text.match(/^\p{L}+/u)?.[0]
    if (w && next && /^\p{Ll}/u.test(next)) { // a word broken over two lines
      const keep = words.has(`${w}-${next}`.toLowerCase()) && !words.has((w + next).toLowerCase())
      end.s = keep ? end.s.trimEnd() : end.s.trimEnd().slice(0, -1)
    } else if (!/\s$/.test(end.s) && !/[\u3040-\u30ff\u3400-\u9fff]$/.test(end.s)) end.s += ' '
    bits.push(...l.bits); open!.last = l
  }
  pages.forEach((p, k) => {
    const ls = all[k]!.filter((l) => !drop.has(l)), figs = [...p.figs].sort((a, b) => a.y - b.y)
    // A column ends where the next line jumps back up the page
    const runs: Line[][] = []; for (const l of ls) { const r = runs[runs.length - 1], z = r?.[r.length - 1]; if (z && l.y > z.y - z.size * 0.6 && !(Math.abs(l.y - z.y) < z.size * 0.5)) r!.push(l); else if (z && Math.abs(l.y - z.y) < z.size * 0.5) r!.push(l); else runs.push([l]) }
    const place = (y: number, x0 = 0, x1 = p.w) => { while (figs[0] && figs[0].y + figs[0].h * 0.5 < y && figs[0].x < x1 && figs[0].x + figs[0].w > x0) { const f = figs.shift()!; close(); out.push({ kind: 'fig', html: `<img src="${f.src}" alt="" style="width:${Math.round(f.w * 1.15)}px"/>`, text: '', page: p.page, y: f.y }) } }
    for (const r of runs) {
      const lefts = new Map<number, number>(); for (const l of r) { const x = Math.round(l.x0 / 2) * 2; lefts.set(x, (lefts.get(x) ?? 0) + 1) }
      const often = [...lefts].filter(([, n]) => n >= Math.max(2, r.length * 0.12)).map(([x]) => x), left = often.length ? Math.min(...often) : Math.min(...r.map((l) => l.x0))
      const right = [...r].map((l) => l.x1).sort((a, b) => b - a)[Math.floor(r.length * 0.1)]!, lead = median(r.slice(1).map((l, i) => l.y - r[i]!.y).filter((d) => d > 1)) || body * 1.2
      r.forEach((l, i) => {
        place(l.y, l.x0, l.x1)
        const heavy = l.bits.every((b) => b.bold || !b.s.trim()), short = l.text.length < 90 && LETTER.test(l.text), prev = open?.last, dy = i ? l.y - r[i - 1]!.y : 0
        const kind = short && l.size >= body * 1.35 ? 'h2' : short && (l.size >= body * 1.14 || (heavy && !ENDS.test(l.text) && l.text.length < 70 && l.x1 < right - body && (i === 0 || dy > lead * 1.25))) ? 'h3' : 'p'
        let join = false
        if (open && prev && open.kind === kind) {
          const flush = l.x0 < left + l.size * 0.7
          if (kind !== 'p') join = i > 0 && prev === r[i - 1] && dy < l.size * 1.9 && Math.abs(l.size - prev.size) < 1
          else if (i > 0) {
            const beside = Math.abs(dy) < l.size * 0.5, cut = prev.x1 < right - Math.max((right - left) * 0.12, l.size * 2) && ENDS.test(prev.text), dent = !flush && prev.x0 < left + l.size * 0.7
            join = !beside && dy < lead * 1.45 && Math.abs(l.size - prev.size) < body * 0.14 && !cut && !dent && !/^(?:[•▪◦‣·–—]|\(?\d{1,2}[.)])\s/.test(l.text)
          } else join = Math.abs(l.size - prev.size) < body * 0.14 && (/^\p{Ll}/u.test(l.text) || (flush && !ENDS.test(prev.text))) // carried over from the last column or page
        }
        if (join) append(l); else { close(); open = { kind, bits: [...l.bits], page: l.page, y: l.y - l.size, last: l } }
      })
    }
    place(Infinity)
  })
  close(); return out
}
