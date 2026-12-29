// Appearance: how the page looks. The page stays in view above it, so every change shows at once.
import { useEffect } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { LEADS, PLAIN, S, T, desk, hush, set, setLook, setNotes, themeOf } from '../app'
import { FACES, faceCss, family } from '../fonts'
import { THEMES } from '../theme'

type Opt<V> = [V, ComponentChildren, string?]
function Seg<V>({ name, value, of, on }: { name: string; value: V; of: Opt<V>[]; on: (v: V) => void }) {
  return <div><div class="lab">{name}</div><div class="seg" role="group" aria-label={name}>{of.map(([v, x, label]) => <button aria-pressed={v === value} aria-label={label} onClick={() => on(v)}>{x}</button>)}</div></div>
}
const Step = ({ name, text, down, up, small = '−', big = '+' }: { name: string; text: string; down: (() => void) | null; up: (() => void) | null; small?: string; big?: string }) => <div class="grow"><div class="lab">{name}</div><div class="step"><button aria-label={`${name}, less`} disabled={!down} onClick={down ?? undefined}>{small}</button><span aria-live="polite">{text}</span><button aria-label={`${name}, more`} disabled={!up} onClick={up ?? undefined}>{big}</button></div></div>
const Toggle = ({ name, on, tap }: { name: string; on: boolean; tap: () => void }) => <button role="switch" aria-checked={on} class="row" style="width:100%;min-height:46px;justify-content:space-between;text-align:left;font-weight:600;font-size:15px" onClick={tap}><span>{name}</span><span class={`tog${on ? ' on' : ''}`} /></button>
const lines = (w: number[], x: (w: number) => number) => <svg aria-hidden="true" width="24" height="20" viewBox="0 0 24 20" fill="currentColor">{w.map((n, i) => <path d={`M${x(n)} ${1 + i * 5}h${n}v2.6h-${n}z`} />)}</svg>
const ALIGN: Opt<typeof S.set.align>[] = [
  ['justify', lines([22, 22, 22, 22], () => 1), 'Justified'], ['start', lines([22, 15, 19, 12], () => 1), 'Left'], ['center', lines([22, 13, 18, 10], (n) => 12 - n / 2), 'Centred'], ['end', lines([22, 15, 19, 12], (n) => 23 - n), 'Right'], ['book', 'Book’s', 'As the book sets it'],
]
const names = { justify: 'Justified', start: 'Left', center: 'Centred', end: 'Right', book: 'as the book sets it' }

export function Look() {
  const s = S.set, t = T(), page = THEMES[themeOf()]!
  // The names below are drawn in their own typefaces
  useEffect(() => { if (document.getElementById('faces')) return; const e = document.createElement('style'); e.id = 'faces'; e.textContent = FACES.map(faceCss).join(''); document.head.append(e) }, [])
  const swatches = <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">{([['Follow sky', t.sky, t.ink, -1], ...THEMES.map(([n, bg, ink], i) => [n, bg, ink, i])] as [string, string, string, number][]).map(([n, bg, ink, i]) => <button aria-pressed={s.theme === i} onClick={() => setLook({ theme: i })} style={`height:56px;border-radius:6px;border:3px solid ${s.theme === i ? '#FF5470' : 'rgba(255,255,255,.16)'};background:${bg};color:${ink};font:600 14px Gabarito,sans-serif`}>{n}</button>)}</div>
  const colour = <div><Toggle name="Window frame, with your charm" on={s.frame} tap={() => setLook({ frame: !s.frame })} /><Toggle name="Chapter pictures and large first letter" on={s.openings} tap={() => setLook({ openings: !s.openings })} /><Toggle name="Show my notes on the page" on={s.notes} tap={() => setNotes(!s.notes)} /></div>
  const spacing = <Seg name="Letter spacing" value={s.spacing} of={[[0, 'Normal'], [1, 'Wider'], [2, 'Widest']]} on={(spacing) => setLook({ spacing })} />, reset = () => setLook({ ...PLAIN }), hyphens = <Toggle name="Break long words at line ends" on={s.hyphens} tap={() => setLook({ hyphens: !s.hyphens })} />
  const sizes = <div style="display:flex;gap:10px"><Step name="Text size" text={String(s.size)} small="A" big="A" down={s.size > 13 ? () => setLook({ size: s.size - 1 }) : null} up={s.size < 38 ? () => setLook({ size: s.size + 1 }) : null} /><Step name="Line spacing" text={['Tight', 'Snug', 'Medium', 'Airy', 'Open'][s.lead]!} down={s.lead > 0 ? () => setLook({ lead: s.lead - 1 }) : null} up={s.lead < LEADS.length - 1 ? () => setLook({ lead: s.lead + 1 }) : null} /></div>
  const layout = <><Seg name={`Alignment, ${names[s.align]}`} value={s.align} of={ALIGN} on={(align) => setLook({ align })} />
    <Seg name="Margins" value={s.margin} of={[[0, 'Narrow'], [1, 'Medium'], [2, 'Wide']]} on={(margin) => setLook({ margin })} />
    <Seg name="Paragraphs" value={s.para} of={[['book', 'Book’s own'], ['indent', 'Indented'], ['space', 'Spaced']] as Opt<typeof s.para>[]} on={(para) => setLook({ para })} />
    <Seg name="Turning pages" value={s.turn} of={[['slide', 'Slide'], ['fold', 'Paper fold'], ['instant', 'Instant']] as Opt<typeof s.turn>[]} on={(turn) => setLook({ turn })} /></>
  // With room, all three lie side by side under the bar and the page stays in view below
  if (desk()) { const col = 'display:flex;flex-direction:column;gap:11px;min-width:0', w = Math.min(1120, S.W - 24), two = S.W < 900; return <div class="pop dark look" role="group" aria-label="Appearance" style={`right:12px;top:${S.T + 54}px;width:${w}px;max-height:${Math.round(Math.max(280, (S.H - S.T - S.B - 116) * 0.68))}px;display:flex;flex-direction:column`}><div class="scroll" style={`padding:16px 22px 16px;display:grid;grid-template-columns:repeat(${two ? 2 : 3},minmax(0,1fr));gap:26px`}>
    <section style={col}><h2 style="font-size:18px">Colour</h2>{swatches}{colour}</section>
    <section style={`${col}${two ? ';grid-row:span 2' : ''}`}><h2 style="font-size:18px">Type</h2><div role="group" aria-label="Typeface" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">{FACES.map((f) => <button class="cut" aria-pressed={s.font === f.id} aria-label={`${f.name}, ${f.kind}`} onClick={() => setLook({ font: f.id })} style={`height:34px;padding:0 10px;border-radius:6px;text-align:left;background:${s.font === f.id ? '#FFE79A' : '#38234A'};color:${s.font === f.id ? '#200E2B' : '#fff'};font:${Math.round(16 * f.fit)}px/34px ${family(f).replace(/"/g, "'")}`}>{f.name}</button>)}</div>{sizes}<div style="display:flex;gap:10px"><div style="flex:3">{spacing}</div><div style="flex:2"><Seg name="Weight" value={s.bold} of={[[false, 'Normal'], [true, 'Bold']]} on={(bold) => setLook({ bold })} /></div></div></section>
    <section style={col}><div class="row" style="justify-content:space-between"><h2 style="font-size:18px">Layout</h2><span class="row" style="margin:-4px -10px -4px 0"><button class="tool" style="height:30px" onClick={reset}>Reset</button><button class="tool" style="height:30px;color:#FFE79A;font-weight:700" onClick={hush}>Done</button></span></div>{layout}{hyphens}</section></div></div> }
  return <div class="sheet dark" style={`height:${Math.min(S.H * 0.5, 372) + S.B}px;display:flex;flex-direction:column`}>
    <div class="row" style="flex:none;height:54px;padding:0 8px 0 12px"><div class="row grow" role="tablist">{['Colour', 'Type', 'Layout'].map((n, i) => <button role="tab" aria-selected={S.tabLook === i} onClick={() => set({ tabLook: i })} style={`height:44px;padding:0 12px;font-weight:700;font-size:17px;text-decoration:${S.tabLook === i ? 'underline 3px #FF5470' : 'none'};text-underline-offset:7px`}>{n}</button>)}</div><button style="height:44px;padding:0 14px;font-weight:700;color:#FFE79A" aria-label="Back to the page" onClick={hush}>Done</button></div>
    <div class="scroll grow" style={`padding:6px 20px ${18 + S.B}px;display:flex;flex-direction:column;gap:16px`}>
      {S.tabLook === 0 && <>{swatches}{colour}</>}
      {S.tabLook === 1 && <><div class="scroll" style="flex:none;overflow-x:auto;overflow-y:hidden;margin:0 -20px;padding:0 20px;display:flex;gap:8px">{FACES.map((f) => <button aria-pressed={s.font === f.id} aria-label={`${f.name}, ${f.kind}`} ref={(e) => { if (e && s.font === f.id && !e.dataset.s) { e.dataset.s = '1'; e.parentElement!.scrollLeft = e.offsetLeft - 120 } }} onClick={() => setLook({ font: f.id })} style={`flex:none;width:112px;height:92px;border-radius:6px;background:${page[1]};color:${page[2]};border:3px solid ${s.font === f.id ? '#FF5470' : 'transparent'}`}><span style={`display:block;font:${Math.round(32 * f.fit)}px/42px ${family(f).replace(/"/g, "'")}`}>Ag</span><span style="display:block;font:600 14px/1.2 Gabarito,sans-serif">{f.name}</span></button>)}</div>{sizes}{spacing}<Toggle name="Bold text" on={s.bold} tap={() => setLook({ bold: !s.bold })} /></>}
      {S.tabLook === 2 && <>{layout}<div>{hyphens}<button style="height:46px;font-weight:700;font-size:15px;color:#FFE79A" onClick={reset}>Reset type and layout</button></div></>}
    </div></div>
}
