import type { ComponentChildren } from 'preact'
import { S, T, count, fills, glow, pct, notesOf, play, winOfMoment } from '../app'
import { PITCH, hoursText, leftText, type Book, type Moment } from '../core'
import { CHARMS, PAUSE, PLAY, pane } from '../theme'

export const P = ({ d, size = 26, w = 3 }: { d: string; size?: number; w?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>
export const I = { search: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM18 18l6 6', add: 'M14 5v18M5 14h18', back: 'M17 6l-8 8 8 8', close: 'M6 6l16 16M22 6L6 22', next: 'M10 5l9 9-9 9', mark: 'M7 4h14v20l-7-6-7 6z', edit: 'M5 23l1-5L19 5l4 4L10 22z' }
export const Icon = ({ label, d, on }: { label: string; d: string; on: () => void }) => <button class="icon" aria-label={label} onClick={on}><P d={d} /></button>
export const Mic = ({ size = 32 }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
export const Glyph = ({ d, size = 24 }: { d: string; size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d={d} /></svg>
export const charmOf = (id = S.set.charm) => CHARMS.find((c) => c.id === id)!
export function CharmArt({ id, size = 50, edge = '#fff', style = '' }: { id?: string; size?: number; edge?: string; style?: string }) {
  const c = charmOf(id)
  return <svg aria-hidden="true" width={size} height={size} viewBox="-3 -3 54 54" style={`display:block;overflow:visible;${style}`}><path d={c.paths.map((p) => p[0]).join('')} fill={edge} stroke={edge} stroke-width="5" stroke-linejoin="round" />{c.paths.map(([d, f]) => <path d={d} fill={f} />)}</svg>
}
export interface Shape { n: number; rows: number; done: number; dark: string; lit: string; pink: string; fresh: string; part: string; all: string }
export function shape(b: Book): Shape {
  const n = count(b), rows = n / 3, full = fills(b), on = full.map((f) => f >= 1), pinks = new Set(notesOf(b.id).map(winOfMoment)), just = S.justLit?.id === b.id ? S.justLit.from : Infinity
  const o = { n, rows, done: on.filter(Boolean).length, dark: '', lit: '', pink: '', fresh: '', part: '', all: '' }; let seen = 0
  for (let w = 0; w < n; w++) { const d = pane(w, rows), k = pinks.has(w) ? 'pink' : on[w] ? (seen >= just ? 'fresh' : 'lit') : 'dark'; if (on[w]) seen++; o[k] += d; o.all += d; const g = glow(b, full[w]!); if (k === 'dark' && g) { const h = 14 * g; o.part += `M${12 + (w % 3) * PITCH} ${((rows - 1 - Math.floor(w / 3)) * PITCH + 14 - h).toFixed(1)}h14v${h.toFixed(1)}h-14z` } }
  return o
}
export const Panes = ({ s }: { s: Shape }) => <g stroke-width="2" stroke-linejoin="round"><path d={s.dark} fill="#fff" stroke="#fff" opacity=".16" />{s.part && <path d={s.part} fill="#FFE79A" />}<path d={s.lit} fill="#FFE79A" stroke="#FFE79A" /><path d={s.pink} fill="#FF5470" stroke="#FF5470" />{s.fresh && <path d={s.fresh} fill="#FFE79A" stroke="#FFE79A" style="animation:lit 1.6s ease-out" />}</g>
export const note = (b: Book) => { const s = shape(b); return b.status === 'want' ? `${s.n} windows, ${hoursText(b.words)}` : s.done === s.n ? `All ${s.n} windows lit` : `${pct(b)}% read, ${leftText(((b.chars - b.pos) * b.words) / b.chars).replace('Under', 'under')} left` }
export const readName = (b: Book) => (b.status === 'want' ? 'Start' : b.status === 'finished' ? 'Read again' : 'Keep reading')
export function Sun({ down = 0 }) {
  const t = T(), z = S.W / 390, night = S.time === 3
  return <div aria-hidden="true" class="sky" style={`position:absolute;left:${t.x * z}px;top:${t.y * z + S.T / 2 + down}px;width:${t.d}px;height:${t.d}px;border-radius:50%;background:${night ? 'none' : t.sun};box-shadow:${night ? 'inset 24px -8px 0 0 #FFF0BF' : 'none'}`} />
}
export const said = (m: Moment) => m.text || (m.kind === 'mark' ? `“${m.quote.replace(/\s+/g, ' ').trim()}”` : '') || (m.state === 'waiting' ? 'Writing down what you said…' : 'Your recording. The words couldn’t be made out.')
export const Wave = ({ m, h, thin = false }: { m: Moment; h: number; thin?: boolean }) => <div class="wave" aria-hidden="true" style={`height:${h}px;${thin ? 'gap:2px' : ''}`}>{(m.levels ?? []).map((l, i) => <i class={S.playing && i / 44 < S.prog ? 'on' : ''} style={`height:${l * 100}%`} />)}</div>
export const Play = ({ m, w, size = 24 }: { m: Moment; w: number; size?: number }) => <button class="red" aria-label={S.playing ? 'Pause' : 'Play'} style={`flex:none;width:${w}px;display:flex;align-items:center;justify-content:center`} onClick={() => play(m.id)}><Glyph size={size} d={S.playing ? PAUSE : PLAY} /></button>
export function when(t: number) {
  const d = new Date(t), h = d.getHours(), day = new Date().toDateString() === d.toDateString(), y = new Date(Date.now() - 864e5).toDateString() === d.toDateString()
  if (Date.now() - t < 120000) return 'Just now'
  const part = h < 5 ? 'late at night' : h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night'
  return `${day ? 'Today' : y ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })}, ${part}`
}
export const Head = ({ title, back, children, size = 36 }: { title: string; back?: () => void; children?: ComponentChildren; size?: number }) => <div class="row" style={`height:56px;padding:0 10px 0 ${back ? 6 : 22}px;justify-content:space-between`}><div class="row">{back && <Icon label="Back" d={I.back} on={back} />}<h1 style={`font-size:${size}px`}>{title}</h1></div><div class="row">{children}</div></div>
