// Finds the panels and speech bubbles on a comic page. Works on plain pixels, so it can be tested.
export interface Pixels { w: number; h: number; /** four numbers per pixel */ data: Uint8ClampedArray | Uint8Array }
/** A part of a picture, 0 to 1 across and down. */
export interface Box { x: number; y: number; w: number; h: number }
type Rect = [number, number, number, number] // left, top, right, bottom

/** Shapes of touching pixels that are on, as rectangles with their sizes. */
function shapes(on: Uint8Array, w: number, h: number): { r: Rect; n: number }[] {
  const seen = new Uint8Array(on.length), out: { r: Rect; n: number }[] = [], stack: number[] = []
  for (let s = 0; s < on.length; s++) {
    if (!on[s] || seen[s]) continue
    let n = 0; const r: Rect = [w, h, 0, 0]; stack.push(s); seen[s] = 1
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i - x) / w; n++
      if (x < r[0]) r[0] = x; if (x > r[2]) r[2] = x; if (y < r[1]) r[1] = y; if (y > r[3]) r[3] = y
      if (x && on[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1) } if (x < w - 1 && on[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1) }
      if (y && on[i - w] && !seen[i - w]) { seen[i - w] = 1; stack.push(i - w) } if (y < h - 1 && on[i + w] && !seen[i + w]) { seen[i + w] = 1; stack.push(i + w) }
    }
    out.push({ r, n })
  }
  return out
}
const area = (r: Rect) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1])
const shared = (a: Rect, b: Rect) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])])

/** Cuts a part along straight gaps that run right across it. `gap` says which pixels could be a gap. */
function cut(gap: Uint8Array, w: number, r: Rect, min: number, depth = 0): Rect[] {
  if (depth > 6) return [r]
  const [l, t, R, B] = r
  for (const down of [true, false]) {
    const len = down ? B - t : R - l, wide = down ? R - l : B - t, clear: boolean[] = []
    for (let k = 0; k <= len; k++) { let n = 0; for (let j = 0; j <= wide; j++) n += down ? gap[(t + k) * w + l + j]! : gap[(t + j) * w + l + k]!; clear.push(n > (wide + 1) * 0.975) }
    const parts: [number, number][] = []; let from = -1
    for (let k = 0; k <= len + 1; k++) { const c = k > len || clear[k]!; if (!c && from < 0) from = k; if (c && from >= 0) { parts.push([from, k - 1]); from = -1 } }
    // Thin leftovers, such as a line of lettering in the gap, are not panels
    const real = parts.filter(([a, b]) => b - a > min)
    if (real.length > 1) return real.flatMap(([a, b]) => cut(gap, w, down ? [l, t + a, R, t + b] : [l + a, t, l + b, B], min, depth + 1))
    if (real.length === 1 && (real[0]![0] > 2 || real[0]![1] < len - 2)) { const [a, b] = real[0]!; r = down ? [l, t + a, R, t + b] : [l + a, t, l + b, B]; return cut(gap, w, r, min, depth + 1) }
  }
  return [r]
}
/** Left to right, then down, the way a page is read. Panels side by side count as one row. */
function ordered(rs: Rect[]): Rect[] {
  const left = [...rs], out: Rect[] = []
  while (left.length) {
    // Next is a panel with nothing unread wholly above it, or beside it to the left
    left.sort((a, b) => a[1] - b[1] || a[0] - b[0])
    const over = (a: Rect, b: Rect) => Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > Math.min(a[3] - a[1], b[3] - b[1]) * 0.45
    const free = left.filter((r) => !left.some((o) => o !== r && ((over(o, r) && o[0] < r[0] - 2 && o[2] < r[0] + (r[2] - r[0]) * 0.5) || (!over(o, r) && o[3] < r[1] + (r[3] - r[1]) * 0.45 && o[1] < r[1] && Math.min(o[2], r[2]) - Math.max(o[0], r[0]) > 4))))
    const next = (free.length ? free : left).reduce((a, b) => (b[1] < a[1] - 3 && !(over(a, b) && b[0] > a[0]) ? b : a)); out.push(next); left.splice(left.indexOf(next), 1)
  }
  return out
}
export function panelsOf({ w, h, data }: Pixels): Box[] {
  const page = w * h; let best: Rect[] = [], top = 0
  for (const light of [true, false]) {
    const gap = new Uint8Array(page), min = Math.round(w * 0.09)
    for (let i = 0; i < page; i++) { const r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!; gap[i] = light ? +(Math.min(r, g, b) > 222) : +(Math.max(r, g, b) < 34) }
    // Gaps join up with the edge of the page. White shirts and black hair don't.
    const out = new Uint8Array(page), stack: number[] = [], add = (i: number) => { if (gap[i] && !out[i]) { out[i] = 1; stack.push(i) } }
    const m = Math.round(w * 0.035); for (let x = 0; x < w; x++) for (let k = 0; k < m; k++) { add(k * w + x); add((h - 1 - k) * w + x) } for (let y = 0; y < h; y++) for (let k = 0; k < m; k++) { add(y * w + k); add(y * w + w - 1 - k) }
    while (stack.length) { const i = stack.pop()!, x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < page - w) add(i + w) }
    // Shave the panels a little, so a hair's breadth of ink across a gap doesn't join two of them
    const on = new Uint8Array(page); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; on[i] = +!(out[i] || out[i - 1] || out[i + 1] || out[i - w] || out[i + w] || out[i - 2] || out[i + 2] || out[i - 2 * w] || out[i + 2 * w]) }
    let rs = shapes(on, w, h).filter((s) => s.n > page * 0.012 && s.n > area(s.r) * 0.3).map((s) => s.r).flatMap((r) => cut(gap, w, r, min))
    rs = rs.filter((r) => r[2] - r[0] > min && r[3] - r[1] > min * 0.7 && area(r) > page * 0.018)
    // A small picture set into a larger one stays part of it, and panels that overlap a lot are one
    for (let again = true; again;) { again = false; outer: for (const a of rs) for (const b of rs) if (a !== b && shared(a, b) > Math.min(area(a), area(b)) * 0.35) { const r: Rect = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; rs = [...rs.filter((x) => x !== a && x !== b), r]; again = true; break outer } }
    const cover = rs.reduce((a, r) => a + area(r), 0) / page, score = rs.length > 1 && rs.length < 16 && cover > 0.45 ? rs.length + cover * 4 : 0
    if (score > top) { top = score; best = rs }
  }
  const p = 3; return ordered(best).map(([l, t, r, b]) => { const x = Math.max(0, l - p), y = Math.max(0, t - p); return { x: x / w, y: y / h, w: (Math.min(w, r + p) - x) / w, h: (Math.min(h, b + p) - y) / h } })
}

export interface Bubble extends Box { /** which pixels belong to it, `mw` by `mh` */ mask: Uint8Array; mw: number; mh: number }
/** The speech bubble at a place, or nothing. A bubble is a plain light shape, closed all round, with lettering inside. */
export function bubbleAt(p: Pixels, fx: number, fy: number): Bubble | null {
  const { w, h, data } = p, X = Math.round(fx * w), Y = Math.round(fy * h), reach = Math.round(w * 0.022), near: [number, number][] = []
  // A finger may land on a letter, so look around it for the paper
  for (let y = Math.max(0, Y - reach); y <= Math.min(h - 1, Y + reach); y++) for (let x = Math.max(0, X - reach); x <= Math.min(w - 1, X + reach); x++) {
    const i = y * w + x, r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!, d = Math.hypot(x - X, y - Y)
    if (d <= reach && Math.min(r, g, b) > 185 && Math.max(r, g, b) - Math.min(r, g, b) < 34) near.push([d, i])
  }
  const tried = new Uint8Array(w * h); let goes = 0
  for (const [, i] of near.sort((a, b) => a[0] - b[0])) if (!tried[i]) { const b = from(p, i, tried, X, Y); if (b && X >= b.x * w - reach && X <= (b.x + b.w) * w + reach && Y >= b.y * h - reach && Y <= (b.y + b.h) * h + reach) return b; if (++goes > 11) break }
  return null
}
function from({ w, h, data }: Pixels, seed: number, tried: Uint8Array, X: number, Y: number): Bubble | null {
  const lum = (i: number) => data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11
  const [cr, cg, cb] = [data[seed * 4]!, data[seed * 4 + 1]!, data[seed * 4 + 2]!], like = (i: number) => Math.abs(data[i * 4]! - cr) + Math.abs(data[i * 4 + 1]! - cg) + Math.abs(data[i * 4 + 2]! - cb) < 78
  const on = new Uint8Array(w * h), stack = [seed], r: Rect = [w, h, 0, 0]; on[seed] = tried[seed] = 1; let n = 0, rim = 0
  while (stack.length) {
    const i = stack.pop()!, x = i % w, y = (i - x) / w; if (++n > w * h * 0.14) return null
    if (x < r[0]) r[0] = x; if (x > r[2]) r[2] = x; if (y < r[1]) r[1] = y; if (y > r[3]) r[3] = y
    // A tail may run off the page, but a long stretch of edge means it's the page itself
    if ((x < 1 || y < 1 || x > w - 2 || y > h - 2) && ++rim > w * 0.07) return null
    for (const j of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, i >= w ? i - w : i, i < w * (h - 1) ? i + w : i]) if (!on[j] && like(j)) { on[j] = tried[j] = 1; stack.push(j) }
  }
  const p = 3, l = Math.max(0, r[0] - p), t = Math.max(0, r[1] - p), mw = Math.min(w, r[2] + p + 1) - l, mh = Math.min(h, r[3] + p + 1) - t
  if (n < w * h * 0.0009 || mw < w * 0.04 || mh < h * 0.012 || mw > w * 0.75) return null
  // Fill the letters in: whatever can't be reached from outside belongs to the bubble
  const outside = new Uint8Array(mw * mh), q: number[] = [], add = (x: number, y: number) => { if (x < 0 || y < 0 || x >= mw || y >= mh) return; const k = y * mw + x; if (!outside[k] && !on[(t + y) * w + l + x]) { outside[k] = 1; q.push(k) } }
  for (let x = 0; x < mw; x++) { add(x, 0); add(x, mh - 1) } for (let y = 0; y < mh; y++) { add(0, y); add(mw - 1, y) }
  while (q.length) { const k = q.pop()!, x = k % mw, y = (k - x) / mw; add(x - 1, y); add(x + 1, y); add(x, y - 1); add(x, y + 1) }
  // Lettering is marks of about the same height. Faces, shirts and headlights have few, or uneven ones.
  const dark = new Uint8Array(mw * mh); let ink = 0
  for (let k = 0; k < dark.length; k++) if (!outside[k]) { const x = k % mw; if (lum((t + (k - x) / mw) * w + l + x) < 135) { dark[k] = 1; ink++ } }
  const marks = shapes(dark, mw, mh).filter((s) => s.n > 3).map((s) => ({ ...s, tall: s.r[3] - s.r[1] + 1 })).sort((a, b) => a.tall - b.tall)
  let sum = 0; const usual = marks.find((s) => (sum += s.n) >= marks.reduce((a, m) => a + m.n, 0) / 2)?.tall ?? 0
  const all = marks.filter((s) => s.tall > usual * 0.6 && s.tall < usual * 1.5 && s.r[2] - s.r[0] < s.tall * 5), clean = all.reduce((a, s) => a + s.n, 0) / Math.max(1, ink)
  // Bubbles joined by a neck are one shape. Then take the lettering nearest the finger, and whatever sits close to it.
  const gap = (a: Rect, b: Rect) => Math.max(a[0] - b[2], b[0] - a[2], (a[1] - b[3]) * 1.1, (b[1] - a[3]) * 1.1, 0), finger: Rect = [X - l, Y - t, X - l, Y - t]
  const m = Math.round(usual * 0.8)
  /** What surrounds the lettering. Tails can be long and thin, so they don't count. */
  const around = (ls: typeof all) => {
    const b: Rect = [mw, mh, 0, 0]; for (const { r: k } of ls) { b[0] = Math.min(b[0], k[0] - m); b[1] = Math.min(b[1], k[1] - m); b[2] = Math.max(b[2], k[2] + m); b[3] = Math.max(b[3], k[3] + m) }
    b[0] = Math.max(0, b[0]); b[1] = Math.max(0, b[1]); b[2] = Math.min(mw - 1, b[2]); b[3] = Math.min(mh - 1, b[3])
    let full = 0, dabs = 0; for (let y = b[1]; y <= b[3]; y++) for (let x = b[0]; x <= b[2]; x++) { full += +!outside[y * mw + x]!; dabs += dark[y * mw + x]! }
    return { body: b, solid: full / Math.max(1, (b[2] - b[0] + 1) * (b[3] - b[1] + 1)), inked: dabs / Math.max(1, full) }
  }
  if (all.length < 2 || usual < h * 0.0045 || usual > w * 0.05 || clean < 0.5) return null
  let letters = all, { body, solid, inked } = around(all)
  if (solid < 0.62) {
    letters = [all.reduce((a, b) => (gap(b.r, finger) < gap(a.r, finger) ? b : a))]; const rest = new Set(all); rest.delete(letters[0]!)
    for (let k = 0; k < letters.length; k++) for (const o of rest) if (gap(letters[k]!.r, o.r) < usual * 1.25) { letters.push(o); rest.delete(o) }
    ;({ body, solid, inked } = around(letters))
  }
  // A row of tall thin bars is a car's grille or a fence
  const wide = letters.map((s) => (s.r[2] - s.r[0] + 1) / s.tall).sort((a, b) => a - b)[letters.length >> 1]!
  if (letters.length < 2 || wide < 0.42 || solid < 0.62 || inked < 0.05 || inked > 0.5 || (letters.length < 5 && (solid < 0.8 || clean < 0.7 || Math.min(cr, cg, cb) < 225))) return null
  // Keep a little of the tail, and the outline: cut to the body with some room, then grow the shape by a hair
  const g = Math.round(usual * 2.2), bx = Math.max(0, body[0] - g), by = Math.max(0, body[1] - g), W = Math.min(mw, body[2] + g + 1) - bx, H = Math.min(mh, body[3] + g + 1) - by, mask = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = +!outside[(by + y) * mw + bx + x]!
  for (let k = 0; k < 2; k++) { const was = mask.slice(); for (let i = 0; i < mask.length; i++) if (!was[i]) { const x = i % W; if ((x && was[i - 1]) || (x < W - 1 && was[i + 1]) || was[i - W] || was[i + W]) mask[i] = 1 } }
  return { x: (l + bx) / w, y: (t + by) / h, w: W / w, h: H / h, mask, mw: W, mh: H }
}
