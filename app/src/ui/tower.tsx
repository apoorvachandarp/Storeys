// A building with friends outside it. The building is always yours: your light, your moments, your charm on the roof. Friends stand on small ledges at the floor they've reached.
import type { ComponentChildren } from 'preact'
import { apart } from '../circle'
import { PITCH } from '../core'
import type { Guest } from '../together'
import { CharmArt, Panes, type Shape } from './bits'

/** From the pavement to the lowest window. */
export const DOOR = 34
/** How tall a building is up to its roof. */
export const tallOf = (rows: number) => rows * PITCH + DOOR + 14
/** What a building has on top, by its place in the row, so neighbours never look the same: its height, the solid part, and what stands on it.
 *  The charm needs the middle of the terrace, so everything else keeps to one side. `sit` is how far the charm moves over. */
export const ROOFS: { up: number; sit: number; d: string; art: [d: string, fill: string][] }[] = [
  // a wall with plants
  { up: 6, sit: 9, d: 'M-4-6h86V0H-4z', art: [['M3-14h20v8H3z', '#C8643C'], ['M5-14q-5-9 1-12q1 5 4 8q-1-9 4-13q3 6 1 13q3-5 7-6q1 7-4 10z', '#5DA66B']] },
  // a water tank on legs
  { up: 5, sit: -10, d: 'M-3-5h84V0H-3z', art: [['M54-13h2.5v8H54zM69-13h2.5v8H69z', '#C9B6FF'], ['M52-30h22v18H52zM50-31l13-7 13 7z', '#8D7BC4']] },
  // a pitched roof with a chimney
  { up: 17, sit: 0, d: 'M-5 0L18-17h42L83 0z', art: [['M60-29h9v20l-9-6z', '#C8643C'], ['M58.5-32h12v4h-12z', '#E99468']] },
  // a parasol and a chair
  { up: 6, sit: -11, d: 'M-4-6h86V0H-4z', art: [['M61.5-28h2v22h-2z', '#FFF1D6'], ['M49-27q14-15 28 0z', '#FF5470'], ['M58.5-27q4.5-14 9 0z', '#FFF1D6']] },
  // an aerial and a line of little lamps
  { up: 6, sit: 9, d: 'M-4-6h86V0H-4z', art: [['M11-36h2v30h-2zM5-33h14v2H5zM7-28h10v2H7z', '#C9B6FF'], ['M12-31q32 24 68 20l.2 1.5q-37 4-69-20z', '#FFF1D6'], ['M27-19.5a2.6 2.6 0 1 0 .1 0zM43-12.5a2.6 2.6 0 1 0 .1 0zM60-9.5a2.6 2.6 0 1 0 .1 0z', '#FFE79A']] },
]
export function Tower({ s, fill, roof = 0, z, children }: { s: Shape; fill: string; roof?: number; z: number; children?: ComponentChildren }) {
  const h = tallOf(s.rows), u = 78, r = ROOFS[roof % 5]!, d = r.d
  return <svg aria-hidden="true" width={u * z} height={h * z} viewBox={`0 0 ${u} ${h}`} style="display:block;overflow:visible"><path class="sky" d={`M0 0h${u}v${h}H0z`} fill={fill} />{r.art.map(([p, f]) => <path d={p} fill={f} />)}<path d={d} fill={fill} /><path d={d} fill="#fff" opacity=".22" /><g transform="translate(0 14)"><Panes s={s} /></g><path d={`M${u / 2 - 9} ${h}v-17a9 9 0 0 1 18 0v17z`} fill="#fff" opacity=".3" />{children}</svg>
}
/** How far a guest reaches out from the wall, ledge and all. */
export const reach = (size: number) => size * 0.86 + 1
/** One friend on a ledge. It moves up by itself as they read. */
export function Ledged({ g, size, x, up, left = false }: { g: Guest; size: number; /** where the wall is */ x: number; up: number; /** on the left side of the building */ left?: boolean }) {
  const lw = size * 0.72, thick = Math.max(2.5, size / 8), off = (lw - size) / 2
  return <div data-guest={g.id} aria-hidden="true" style={`position:absolute;left:${left ? x - lw : x}px;bottom:${up - thick}px;width:${lw}px;height:${thick + size}px;transition:bottom 1.1s cubic-bezier(.4,0,.2,1);pointer-events:none`}>
    {g.now && <i class="near" style={`left:${off - size * 0.1}px;bottom:${thick - size * 0.1}px;width:${size * 1.2}px;height:${size * 1.2}px;background:${g.tint}`} />}
    <CharmArt of={g} size={size} style={`position:absolute;left:${off}px;bottom:${thick - size * 0.05}px`} /><i data-ledge style={`position:absolute;left:0;bottom:0;width:${lw}px;height:${thick}px;border-radius:${left ? '2px 0 0 2px' : '0 2px 2px 0'};background:${g.tint}`} /></div>
}
/** How high a floor is. Whoever has finished stands level with the top floor: the roof is yours. */
export const floorAt = (at: number, rows: number, z: number) => (DOOR + Math.min(at * rows, rows - 1) * PITCH) * z
/** Friends along the right wall. When two are on the same floor, one ledge goes a little higher, so nobody stands on anybody. */
export function Guests({ list, x, rows, z, size, most = 3 }: { list: Guest[]; x: number; rows: number; z: number; size: number; most?: number }) {
  const top = floorAt(1, rows, z), gap = size * 1.24, room = Math.max(1, Math.min(most, Math.floor(top / gap) + 1)), l = [...list].sort((a, b) => Number(b.now) - Number(a.now) || b.at - a.at).slice(0, room), up = apart(l.map((g) => floorAt(g.at, rows, z)), gap, top)
  return <>{l.map((g, i) => <Ledged key={g.id} g={g} size={size} x={x} up={up[i]!} />)}</>
}
/** The city far away. */
export const City = ({ w, fill }: { w: number | string; fill: string }) => <svg aria-hidden="true" width={w} height="150" viewBox="0 0 546 150" preserveAspectRatio="xMidYMax slice" style="position:absolute;left:0;bottom:0;opacity:.6" fill={fill}><path d="M0 150V96h30V70h34v34h22V58h16l10-14 10 14h16v46h30V80h40v26h22V48h36v44h26V74h32v34h24V62h14V46h20v16h14v42h34V84h30v-20h36v44h26V72h34v28h28v50z" /></svg>
