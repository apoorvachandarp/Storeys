import type { ComponentChildren } from 'preact'
import { S, T, count, fills, glow, offsetOf, pct, notesOf, play } from '../app'
import { PITCH, hoursText, leftText, windowFill, windowOf, type Book, type Moment } from '../core'
import { theirWindows } from '../together'
import { artOf, type Dress } from '../charm'
import { CHARMS, PAUSE, PLAY, pane } from '../theme'

export const P = ({ d, size = 26, w = 3 }: { d: string; size?: number; w?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>
export const I = { search: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM18 18l6 6', add: 'M14 5v18M5 14h18', back: 'M17 6l-8 8 8 8', close: 'M6 6l16 16M22 6L6 22', next: 'M10 5l9 9-9 9', mark: 'M7 4h14v20l-7-6-7 6z', edit: 'M5 23l1-5L19 5l4 4L10 22z', list: 'M4 7h20M4 14h20M4 21h12', full: 'M4 10V4h6M18 4h6v6M24 18v6h-6M10 24H4v-6', small: 'M10 4v6H4M24 10h-6V4M18 24v-6h6M4 18h6v6', type: 'M3 22l6-16 6 16M5.200 16.500h7.600M20.500 14.500a3.800 3.800 0 1 0 0 7.600a3.800 3.800 0 0 0 0-7.600M24.300 14v8.500' }
export const Icon = ({ label, d, on }: { label: string; d: string; on: () => void }) => <button class="icon" aria-label={label} onClick={on}><P d={d} /></button>
/** A button that says what it does, for wide windows. */
export const Tool = ({ label, d, on, cls = '', style, pressed, open, keys }: { label: string; d?: string; on: () => void; cls?: string; style?: string; pressed?: boolean; open?: boolean; keys?: string }) => <button class={`tool ${cls}`} style={style} aria-pressed={pressed} aria-expanded={open} aria-keyshortcuts={keys} onClick={on}>{d && <P d={d} size={19} />}<span>{label}</span></button>
export const Mic = ({ size = 32 }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
export const Glyph = ({ d, size = 24 }: { d: string; size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d={d} /></svg>
export const charmOf = (id = S.set.charm) => CHARMS.find((c) => c.id === id) ?? CHARMS[0]!
/** A charm with a white edge, like a sticker. Without a name it's the reader's own, in the colours they chose. `of` is somebody else's. */
export function CharmArt({ id, look, of, size = 50, edge = '#fff', style = '' }: { id?: string; look?: Dress; of?: { charm: string; look?: Dress }; size?: number; edge?: string; style?: string }) {
  const art = of ? artOf(of.charm, of.look) : id ? artOf(id, look) : artOf(S.set.charm, S.set.looks[S.set.charm])
  return <svg aria-hidden="true" width={size} height={size} viewBox="-3 -3 54 54" style={`display:block;overflow:visible;${style}`}><path d={art.map((p) => p[0]).join('')} fill={edge} stroke={edge} stroke-width="5" stroke-linejoin="round" />{art.map(([d, f]) => <path d={d} fill={f} />)}</svg>
}
export interface Shape { n: number; rows: number; done: number; dark: string; lit: string; pink: string; fresh: string; part: string; all: string; /** notes by friends, in their colour */ theirs: [d: string, tint: string][]; /** notes that wait for their page */ mail: [d: string, tint: string][] }
/** `cols` and `n` are for a building that's wider than usual, or has more windows. */
export function shape(b: Book, cols = 3, n = count(b)): Shape {
  const rows = n / cols, full = n === count(b) ? fills(b) : b.status === 'finished' ? Array<number>(n).fill(1) : windowFill(b.far, b.chars, n), on = full.map((f) => f >= 1), pinks = new Set(notesOf(b.id).map((m) => windowOf(offsetOf(m), b.chars, n))), by = theirWindows(b, n), just = S.justLit?.id === b.id ? S.justLit.from : Infinity
  const o: Shape = { n, rows, done: on.filter(Boolean).length, dark: '', lit: '', pink: '', fresh: '', part: '', all: '', theirs: [], mail: [] }; let seen = 0
  for (let w = 0; w < n; w++) { const d = pane(w, rows, cols), x = by.get(w), k = pinks.has(w) ? 'pink' : on[w] ? (seen >= just ? 'fresh' : 'lit') : 'dark'; if (on[w]) seen++; o.all += d; if (x && !x.shut && k !== 'pink') { o.theirs.push([d, x.tint]); continue } o[k] += d; if (x?.shut && k === 'dark') o.mail.push([`${d}m0 2l6 5 6-5`, x.tint]); const g = glow(b, full[w]!); if (k === 'dark' && g) { const h = 14 * g; o.part += `M${12 + (w % cols) * PITCH} ${((rows - 1 - Math.floor(w / cols)) * PITCH + 14 - h).toFixed(1)}h14v${h.toFixed(1)}h-14z` } }
  return o
}
export const Panes = ({ s }: { s: Shape }) => <g stroke-width="2" stroke-linejoin="round"><path d={s.dark} fill="#fff" stroke="#fff" opacity=".16" />{s.part && <path d={s.part} fill="#FFE79A" />}<path d={s.lit} fill="#FFE79A" stroke="#FFE79A" /><path d={s.pink} fill="#FF5470" stroke="#FF5470" />{s.theirs.map(([d, c]) => <path d={d} fill={c} stroke={c} />)}{s.mail.map(([d, c]) => <path data-mail d={d} fill="none" stroke={c} />)}{s.fresh && <path d={s.fresh} fill="#FFE79A" stroke="#FFE79A" style="animation:lit 1.6s ease-out" />}</g>
export const note = (b: Book) => { const s = shape(b); return b.status === 'want' ? `${s.n} windows, ${hoursText(b.words)}` : s.done === s.n ? `All ${s.n} windows lit` : `${pct(b)}% read, ${leftText(((b.chars - b.pos) * b.words) / b.chars).replace('Under', 'under')} left` }
export const readName = (b: Book) => (b.status === 'want' ? 'Start' : b.status === 'finished' ? 'Read again' : 'Keep reading')
export function Sun({ down = 0, w = S.W }) {
  const t = T(), z = w / 390, big = w >= 560, night = S.time === 3, y = big ? Math.min(t.y, S.H * 0.16) : t.y * z
  return <div aria-hidden="true" class={night ? 'sky' : 'sky sun'} style={`position:absolute;left:${t.x * z}px;top:${y + S.T / 2 + down}px;width:${t.d}px;height:${t.d}px;border-radius:50%;background:${night ? 'none' : t.sun};${night ? 'box-shadow:inset 24px -8px 0 0 #FFF0BF' : ''}`} />
}
export const said = (m: Moment) => m.text || (m.kind === 'mark' ? `“${m.quote.replace(/\s+/g, ' ').trim()}”` : '') || ('by' in m ? 'A voice note' : m.state === 'waiting' ? 'Writing down what you said…' : 'Your recording. The words couldn’t be made out.')
export const Wave = ({ m, h, thin = false }: { m: Moment; h: number; thin?: boolean }) => <div class="wave" aria-hidden="true" style={`height:${h}px;${thin ? 'gap:2px' : ''}`}>{(m.levels ?? []).map((l, i) => <i class={S.playing && i / 44 < S.prog ? 'on' : ''} style={`height:${l * 100}%`} />)}</div>
export const Play = ({ m, w, size = 24 }: { m: Moment; w: number; size?: number }) => <button class="red" aria-label={S.playing ? 'Pause' : 'Play'} style={`flex:none;width:${w}px;display:flex;align-items:center;justify-content:center`} onClick={() => play(m.id)}><Glyph size={size} d={S.playing ? PAUSE : PLAY} /></button>
export function when(t: number) {
  const d = new Date(t), h = d.getHours(), day = new Date().toDateString() === d.toDateString(), y = new Date(Date.now() - 864e5).toDateString() === d.toDateString()
  if (Date.now() - t < 120000) return 'Just now'
  const part = h < 5 ? 'late at night' : h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night'
  return `${day ? 'Today' : y ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })}, ${part}`
}
export const Head = ({ title, back, children, size = 36, mid = false }: { title: string; back?: () => void; children?: ComponentChildren; size?: number; /** lined up with a middle column on wide screens */ mid?: boolean }) => <div class="row" style={`height:56px;padding:${mid ? `0 calc(var(--side) - 12px) 0 ${back ? 'calc(var(--side) - 16px)' : 'var(--side)'}` : `0 10px 0 ${back ? 6 : 22}px`};justify-content:space-between`}><div class="row">{back && <Icon label="Back" d={I.back} on={back} />}<h1 style={`font-size:${size}px;white-space:nowrap`}>{title}</h1></div><div class="row">{children}</div></div>

const STARS: [number, number, number][] = [[8, 14, 3], [22, 7, 2], [36, 22, 3], [50, 9, 2], [61, 27, 3], [90, 6, 3], [92, 33, 2], [14, 36, 2], [28, 45, 2], [47, 40, 3], [75, 47, 2], [5, 55, 3], [58, 56, 2], [84, 60, 3], [38, 62, 2], [68, 12, 2], [18, 26, 2], [80, 40, 2]]
const BIRD = 'M0 6q9-11 16 0q7-11 16 0', CLOUD = 'M14 44a16 16 0 0 1 4-31 26 26 0 0 1 49-6 19 19 0 0 1 24 37z'
/** A few birds going the same way. `top` is where they fly, `secs` how long they take to cross. */
const Flock = ({ top, secs, late, size, ink, at }: { top: number; secs: number; late: number; size: number; ink: string; at: number }) => <div class="cross" style={`top:${top}%;left:${at}%;--secs:${secs}s;--late:-${late}s`}>{[[0, 0, 0], [34, 15, .35], [62, -7, .7]].map(([x, y, d]) => <svg width={32 * size} height={14 * size} viewBox="-2 -4 36 14" class="flap" style={`position:absolute;left:${x! * size}px;top:${y! * size}px;animation-delay:-${d}s`} fill="none" stroke={ink} stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d={BIRD} /></svg>)}</div>
const Cloud = ({ top, secs, late, size, at, fade = 1 }: { top: number; secs: number; late: number; size: number; at: number; fade?: number }) => <svg class="cross" width={106 * size} height={50 * size} viewBox="0 -8 106 54" style={`top:${top}%;left:${at}%;opacity:${fade};--secs:${secs}s;--late:-${late}s`} fill="#fff"><path d={CLOUD} /></svg>
/** What moves in the sky behind the street: birds and clouds by day, stars by night. It holds still if the phone asks for less motion. */
export function Alive() {
  const n = S.time, t = T(), big = S.W >= 700; return <div aria-hidden="true" class="fill" style="pointer-events:none" key={n}>
    {n === 3 && STARS.map(([x, y, d], i) => <i class="star" style={`left:${x}%;top:${y}%;width:${d}px;height:${d}px;--secs:${(2.6 + (i % 5) * 0.8).toFixed(1)}s;--late:-${((i * 1.7) % 5).toFixed(1)}s`} />)}
    {n === 3 && <><i class="shoot" /><i class="shoot" style="top:30%;left:78%;animation-delay:11s;animation-duration:23s" /></>}
    {n === 2 && STARS.slice(0, 6).map(([x, y], i) => <i class="star" style={`left:${x}%;top:${y * 0.6 + 12}%;width:2px;height:2px;--secs:${3 + i * 0.6}s;--late:-${i}s;opacity:.7`} />)}
    {n === 0 && <><Cloud top={20} secs={120} late={70} size={0.8} at={58} fade={0.75} /><Cloud top={47} secs={160} late={20} size={1.1} at={6} fade={0.6} /><Flock top={30} secs={30} late={12} size={0.9} ink={t.ink} at={44} /><Flock top={17} secs={44} late={38} size={0.6} ink={t.ink} at={20} /></>}
    {n === 1 && <><Cloud top={17} secs={95} late={60} size={1.05} at={8} /><Cloud top={34} secs={130} late={20} size={1.35} at={56} fade={0.9} /><Cloud top={52} secs={110} late={90} size={0.75} at={22} fade={0.8} /><Flock top={27} secs={36} late={8} size={0.75} ink={t.ink} at={38} /></>}
    {n === 2 && <><Cloud top={30} secs={150} late={40} size={1.2} at={4} fade={0.28} /><Flock top={22} secs={34} late={10} size={0.9} ink={t.ink} at={30} /><Flock top={36} secs={48} late={30} size={0.6} ink={t.ink} at={12} /></>}
    {big && n < 3 && <><Cloud top={13} secs={170} late={120} size={1.7} at={70} fade={n === 1 ? 0.95 : n === 0 ? 0.7 : 0.25} /><Cloud top={38} secs={210} late={60} size={1.4} at={84} fade={n === 1 ? 0.8 : n === 0 ? 0.6 : 0.22} /><Flock top={20} secs={52} late={26} size={1.1} ink={t.ink} at={62} /></>}
  </div>
}
