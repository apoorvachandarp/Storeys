// The bar along the bottom of a book, with the charm where you are. Pull the charm, or anywhere on the bar, and the pages go past.
import { useRef, useState } from 'preact/hooks'
import { S, comicPage, count, cur, desk, fills, flipPages, glow, goBack, hereText, hush, jump, notesOf, offsetOf, panelByPanel, pct, placeText, reader, record, scrub, scrubbed, set, showMoment, stay, winOfMoment } from '../app'
import { chapterAt, chapterName, windowOf } from '../core'
import { CharmArt, Mic } from './bits'
import * as tg from '../together'

/** `high` is how tall the bar is, `left` how much is left to read, `ink` the colour of the letters on it. */
export function Ledge({ high, left, ink, edge }: { high: number; left: string; ink: string; edge: string }) {
  const b = cur(), big = desk(), f = S.set.frame, at = S.scrub ?? S.page?.start ?? b.pos, pulling = S.scrub !== null, n = count(b), ms = S.set.notes ? [...notesOf(b.id), ...tg.shownNotes(b.id).filter((m) => m.kind !== 'mark')] : [], room = tg.sharedOf(b.id), mates = room?.show && !room.paused ? tg.here(room).filter((p) => p.here && !p.here.hid && !p.done) : []
  const [over, hover] = useState<number | null>(null), press = useRef<{ id: number; x: number; y: number; by: number; went: boolean; charm: boolean } | null>(null), went = useRef(false)
  // The bar starts and ends far enough from the edges for the charm to stand on it
  const from = f || big ? 31 : 24, wide = S.W - from * 2, walk = (o: number) => from + wide * Math.min(1, o / b.chars), place = (x: number) => Math.max(0, Math.min(1, (x - from) / wide)) * (b.chars - 1)
  const inside = (w: number) => ms.filter((m) => winOfMoment(m) === w), strip = (e: PointerEvent) => !big || e.clientY < S.H - high + 20
  const down = (e: PointerEvent) => { went.current = false; if (e.button || !e.isPrimary || !strip(e)) return; const charm = !!(e.target as Element).closest('[role=slider]'); press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, by: charm ? walk(at) - e.clientX : 0, went: false, charm }
    // Held from the start, or a quick pull has left the charm before the first move is seen
    if (charm || big) (e.currentTarget as Element).setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    const p = press.current
    if (!p) { if (big && e.pointerType === 'mouse') hover(strip(e) && !(e.target as Element).closest('[role=slider]') ? place(e.clientX) : null); return }
    if (e.pointerId !== p.id) return
    if (!p.went && Math.hypot(e.clientX - p.x, e.clientY - p.y) > (e.pointerType === 'mouse' ? 3 : 8)) { p.went = went.current = true; hover(null); if (!p.charm && !big) (e.currentTarget as Element).setPointerCapture(p.id) }
    if (p.went) scrub(place(e.clientX + p.by))
  }
  const up = (e: PointerEvent) => {
    const p = press.current; if (!p || e.pointerId !== p.id) return; press.current = null
    if (p.went) return scrubbed()
    if (!big || p.charm || e.type !== 'pointerup') return
    // A click goes there. On a pink window it opens the note.
    const o = place(e.clientX), notes = inside(windowOf(o, b.chars, n)); hover(null); if (notes.length) showMoment(notes[0]!.id); else jump(Math.round(o))
  }
  const tip = pulling ? S.scrub! : over, notes = tip !== null && !pulling ? inside(windowOf(tip, b.chars, n)).length : 0, full = big ? fills(b) : [], pale = f ? 'rgba(255,255,255,.2)' : `color-mix(in srgb,${ink} 18%,transparent)`, lit = f ? '#FFE79A' : `color-mix(in srgb,${ink} 58%,transparent)`
  const where = <button aria-label={`You’re at ${hereText()}. Show ${S.set.pages ? 'a percentage' : 'page numbers'} instead`} class={big ? 'tool' : ''} style={big ? 'padding:0 12px;margin-right:-12px' : `pointer-events:auto;height:${f ? 36 : 30}px;min-width:58px;padding:0 ${f ? 16 : 24}px;margin-right:-${f ? 16 : 24}px;text-align:right`} onClick={() => { if (!went.current) flipPages() }}>{pulling ? (S.set.pages ? `Page ${reader()?.pageOf(at).toLocaleString('en')}` : placeText(at)) : hereText()}</button>
  return <div class="ledge" style={`height:${high}px;color:${ink};touch-action:none${pulling ? ';cursor:grabbing' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => hover(null)}>
    {big ? <>
      <div aria-hidden="true" style={`position:absolute;left:0;right:0;top:0;height:20px;cursor:pointer`}><div style={`position:absolute;left:${from}px;right:${from}px;top:${f ? 3 : 5}px;height:${f ? 12 : 8}px;display:flex;gap:3px`}>{full.map((x, w) => { const g = glow(b, x); return <i style={`flex:1;border-radius:2px;background:${inside(w).length ? '#FF5470' : g >= 1 ? lit : g ? `linear-gradient(to right,${lit} ${g * 100}%,${pale} 0)` : pale}`} /> })}</div></div>
      <div class="row" style={`position:absolute;left:0;right:0;top:19px;height:42px;padding:0 24px;gap:12px;font:600 15px/1 Gabarito,sans-serif`}><span class="cut" style="flex:1 1 0">{left}</span>
        <div class="row" style="gap:8px">{S.back !== null && !pulling && <><button class="tool" style="background:#FFE79A;color:#200E2B" onClick={goBack}>Back to {S.set.pages ? '' : 'my place, '}{placeText(S.back)}</button><button class="tool" onClick={stay}>Read from here</button></>}{comicPage() && <button class="tool fade" onClick={panelByPanel}>{reader()?.guided ? 'Whole page' : 'Panel by panel'}</button>}<button class="tool red fade" onClick={() => void record()}><Mic size={20} />Record a thought</button></div>
        <div class="row" style="flex:1 1 0;justify-content:flex-end">{where}</div></div></>
      : <>
        <button class="fill" aria-label={`Show controls. You’re at ${pct(b, at)}%, ${left}`} onClick={() => { if (went.current) return; hush(); set({ panel: 'controls', win: null }) }} />
        {f ? <span aria-hidden="true" class="bar" style="pointer-events:none"><i style={`width:${walk(at)}px${pulling ? ';transition:none' : ''}`} />{ms.map((m) => <b style={`left:${walk(offsetOf(m)) - 2}px`} />)}</span> : null}
        <span class="row" style={`position:relative;pointer-events:none;justify-content:space-between;padding:0 ${f ? 16 : 24}px;height:${f ? 36 : 24}px;font:600 ${f ? 14 : 13}px/1 Gabarito,sans-serif${f ? '' : ';opacity:.7'}`}><span>{left}</span>{where}</span>
        {!f && <span aria-hidden="true" class="bar thin" style={`pointer-events:none;--track:${ink}2b`}><i style={`width:${(100 * at) / b.chars}%;background:${ink}${pulling ? ';transition:none' : ''}`} />{ms.map((m) => <b style={`left:${(100 * offsetOf(m)) / b.chars}%`} />)}</span>}</>}
    {mates.map((p) => <div key={p.id} role="img" aria-label={`${p.name} is at ${Math.round(100 * p.here!.p)}%`} style={`position:absolute;pointer-events:none;transition:left .9s cubic-bezier(.3,1.1,.5,1);${f || big ? `left:${walk(p.here!.p * b.chars) - 14}px;top:${f ? -27 : -13}px` : `left:${24 + (S.W - 48) * p.here!.p - 6}px;bottom:${high - 34}px`}`}>{f || big ? <CharmArt id={p.charm} size={28} edge={tg.tintOf(room!, p.id).card} /> : <i style={`display:block;width:12px;height:12px;border-radius:50%;background:${tg.tintOf(room!, p.id).line};box-shadow:0 0 0 2px ${edge}`} />}</div>)}
    {(f || big) && <div role="slider" tabIndex={0} aria-label="Your place in the book. Pull it to go through the pages" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(b, at)} aria-valuetext={`${hereText()}, ${chapterName(b.chapters[chapterAt(b.chapters, at)]!.label)}`} style={`${f ? 'view-transition-name:sitter;' : ''}position:absolute;left:${walk(at) - 21}px;top:${f ? -40 : -12}px;width:42px;height:42px;cursor:${pulling ? 'grabbing' : 'grab'};touch-action:none;transition:${pulling ? 'none' : 'left .5s cubic-bezier(.3,1.2,.5,1)'}`}>{f ? <CharmArt size={42} edge={edge} /> : <span style={`position:absolute;left:12px;top:12px;width:18px;height:18px;border-radius:50%;background:${ink};box-shadow:0 0 0 4px ${edge}`} />}</div>}
    {tip !== null && <div class="tip" style={`left:${Math.max(120, Math.min(S.W - 120, walk(tip)))}px;bottom:${high + (pulling && f ? 48 : 12)}px`}><div class="cut">{b.chapters.length < 2 ? b.title : chapterName(b.chapters[chapterAt(b.chapters, tip)]!.label)}</div><div style="margin-top:2px;font-weight:500;font-size:14px">{S.set.pages ? `Page ${reader()?.pageOf(tip).toLocaleString('en')}` : placeText(tip)}{notes ? `. Open ${notes === 1 ? 'the note' : `${notes} notes`}` : ''}</div></div>}
  </div>
}
