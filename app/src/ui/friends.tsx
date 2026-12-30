// Friends: one street, like your own. Everyone you read with looks out of a window at the top, and the buildings below are the books you share with whoever you choose.
import type { ComponentChildren } from 'preact'
import { S, T, back, bookOf, desk, go, goFriends, openBook, pct, say, set, shelf, stopSound } from '../app'
import { apart, askNow, named, questionNo, type Ask, type Person, type Room } from '../circle'
import { PITCH, lastUsed, leftText, pickOf, skyAt, windowCount, type Book } from '../core'
import { keepsake } from '../keepsake'
import { ASKS, TIMES, pane } from '../theme'
import * as tg from '../together'
import type { Club, Friend, Guest } from '../together'
import { Alive, CharmArt, Head, I, Icon, P, Sun, readName, shape, type Shape } from './bits'
import { Nav, fitName, fits, navH } from './street'
import { City, DOOR, Guests, Ledged, ROOFS, Tower, floorAt, reach, tallOf } from './tower'

/** Whoever's street is open: a friend's or a club's. Both work the same way. */
type Group = Friend | Club
const isClub = (g: Group): g is Club => 'them' in g
const zone = () => -new Date().getTimezoneOffset(), soft = 'color:#E6DDF0', gab = 'Gabarito,sans-serif'
/** The sky over somebody, by their own clock. */
export const skyOf = (p?: Person) => (!p || p.tz === null ? S.time : skyAt(Date.now() + (p.tz - zone()) * 60000))
/** What time it is for somebody whose clock is not the reader's. */
const clockOf = (p?: Person) => (!p || p.tz === null || Math.abs(p.tz - zone()) < 30 ? '' : new Date(Date.now() + (p.tz - zone()) * 60000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
const colorOf = (r: Room) => bookOf(r.book)?.color ?? pickOf(r.id) % 5
/** A shared book's building. Without the book here yet, it's still dark. */
function shapeOf(r: Room): Shape {
  const b = bookOf(r.book); if (b) return shape(b)
  const n = windowCount(r.copy.words), rows = n / 3; return { n, rows, done: 0, dark: Array.from({ length: n }, (_, w) => pane(w, rows)).join(''), lit: '', pink: '', fresh: '', part: '', all: '', theirs: [], mail: [] }
}
/** Where a book is meant to go. */
const Plot = ({ w, h, ink, plus }: { w: number; h: number; ink: string; plus?: boolean }) => { const arm = Math.min(10, w * 0.24); return <svg aria-hidden="true" width={w} height={h} style="display:block;overflow:visible" fill="none" stroke={ink} stroke-width={w < 40 ? 2 : 2.5}><path d={`M1 ${h}V1h${w - 2}v${h}`} fill={ink} fill-opacity=".12" stroke-dasharray={w < 40 ? '4 4' : '7 6'} />{plus && <path d={`M${w / 2} ${h / 2 - arm}v${arm * 2}M${w / 2 - arm} ${h / 2}h${arm * 2}`} stroke-width={w < 40 ? 2.5 : 3.5} stroke-linecap="round" />}</svg> }

// ---- everyone, at their windows
/** A window with somebody in it, under the sky they have right now. It's lit while they're reading. */
function Win({ size, wide = size, label, more, on, lit, sky, tint, news = 0, ink, act, name, children }: { size: number; wide?: number; label: string; /** a second line, smaller */ more?: string; /** chosen */ on?: boolean; lit?: boolean; /** nobody's there yet when it's left out */ sky?: number; tint?: string; news?: number; ink: string; act: () => void; /** for a screen reader */ name: string; children?: ComponentChildren }) {
  const k = sky === undefined ? undefined : TIMES[sky]!, orb = size * 0.2, pick = '#FF7A45'
  return <button data-window aria-label={name} aria-pressed={on} onClick={act} style={`position:relative;flex:none;width:${wide + 14}px;color:${ink}`}>
    <span aria-hidden="true" style={`position:relative;display:block;width:${wide}px;height:${size}px;margin:0 auto;border-radius:5px;${k ? `box-shadow:0 0 0 ${on ? `5px ${pick},0 0 0 7px #200E2B` : '3px rgba(255,255,255,.72)'}` : ''}`}>
      <span style={`position:absolute;inset:0;border-radius:5px;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;${k ? (lit ? 'background:#FFE79A' : `background:linear-gradient(to top,${k.low} 12%,${k.sky} 74%)`) : `border:2.5px dashed ${ink};background:color-mix(in srgb,${ink} 10%,transparent)`}`}>{k && !lit && <i style={`position:absolute;right:${size * 0.1}px;top:${size * 0.1}px;width:${orb}px;height:${orb}px;border-radius:50%;${sky === 3 ? `box-shadow:inset ${orb * 0.3}px ${-orb * 0.1}px 0 0 #FFF0BF` : `background:${k.sun}`}`} />}{children}</span>
      {k && !on && <i style="position:absolute;left:-7px;right:-7px;bottom:-7px;height:6px;border-radius:2px;background:#fff" />}
      {news > 0 && <b style={`position:absolute;right:-9px;top:-9px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:${tint};color:#200E2B;box-shadow:0 0 0 2.500px #200E2B;font:700 13px/22px ${gab}`}>{news}</b>}</span>
    <span aria-hidden="true" class={wide > size && !on ? 'two' : 'cut'} style={`${on ? `display:block;width:fit-content;max-width:${wide + 18}px;margin:12px 50% 0;transform:translateX(-50%);padding:3px 8px 4px;border-radius:7px;background:#200E2B;color:#fff;white-space:nowrap` : `display:${wide > size ? '-webkit-box' : 'block'};margin-top:13px`};font:${on ? 700 : 600} ${Math.max(12, fitName(label, wide + (on ? 2 : 12), size > 56 ? 16 : 14, 1, 12))}px/1.2 ${gab}`}>{label}</span>{more && <span aria-hidden="true" class="cut" style={`display:block;font:500 13px/1.2 ${gab};opacity:.85`}>{more}</span>}</button>
}
type Who = { id: string; wide: number; on: boolean; draw: (ink: string) => ComponentChildren }
/** One window for each friend and club, always in the same order, so nobody moves while you're about to tap. */
function everyone(size: number, now?: Room): Who[] {
  const tell = (r: Room) => () => { stopSound(); set({ rsel: r.id, rall: false, sheet: '' }) }, art = Math.round(size * 0.8), first = (f: Friend) => Math.min(...f.all.map((r) => r.made))
  return [...tg.friends().sort((a, b) => first(a) - first(b)).map((f): Who => { const on = !!now && f.all.includes(now), news = f.news.length + f.asks.length, time = clockOf(f.p); return { id: f.all[0]!.id, wide: size, on, draw: (ink) => <Win key={f.all[0]!.id} {...{ size, on, news, ink }} tint={f.tint} label={f.name} more={time} lit={!!f.now} sky={f.p ? skyOf(f.p) : 3} act={tell(f.now ?? f.last)} name={`${f.name}. ${tg.doing(f)}${time ? `. It’s ${time} there` : ''}`}>
      {f.p ? <CharmArt of={f} size={art} style="margin-bottom:-1px" /> : <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 28 28" fill="none" stroke="#FFE79A" stroke-width="2.500" stroke-linejoin="round" style={`margin-bottom:${size * 0.2}px`}><path d="M3 7h22v15H3zM3 7l11 9 11-9" /></svg>}</Win> } }),
  ...tg.clubs().sort((a, b) => a.all[0]!.made - b.all[0]!.made).map((c): Who => { const l = c.them, wide = Math.round(size * (l.length > 1 ? 1.75 : 1.4)), small = Math.round(size * 0.62), on = !!now && c.all.includes(now), id = c.all[0]!.id, news = c.news.length + c.asks.length; return { id, wide, on, draw: (ink) => <Win key={id} {...{ size, wide, on, ink, news }} tint="#C9B6FF" label={c.name} sky={S.time} lit={!!c.now} act={tell(c.now ?? c.last)} name={`${c.name}, a book club. ${c.rooms.length > 1 ? `${c.rooms.length} books` : tg.titleOf(c.last.copy)}${c.asks.length ? `, ${c.asks.length} new` : ''}`}>{[<CharmArt key="me" size={small} />, ...l.slice(0, 3).map((p) => <CharmArt key={p.id} of={p} size={small} style={`margin-left:${-small * (l.length > 1 ? 0.3 : 0.1)}px`} />)]}</Win> } })]
}
/** The row of windows. Whoever doesn't fit is one tap further, and the last window is for somebody new. */
function Windows({ w, size, ink, now }: { w: number; size: number; ink: string; now?: Room }) {
  const gap = size > 56 ? 14 : 5, all = everyone(size, now), cost = (x: Who) => x.wide + 14 + gap, end = size + 14
  let show = all; if (all.reduce((n, x) => n + cost(x), end) > w) { const now = all.find((x) => x.on), some = new Set(now ? [now] : []); let room = w - end * 2 - gap - (now ? cost(now) : 0); for (const x of all) { if (some.has(x)) continue; if (cost(x) > room) break; room -= cost(x); some.add(x) } show = all.filter((x) => some.has(x)) }
  const rest = all.length - show.length
  return <div role="group" aria-label="Who you read with" style={`display:flex;align-items:flex-start;gap:${gap}px`}>{show.map((x) => x.draw(ink))}{rest > 0 && <Win size={size} ink={ink} label="Everyone" name={`Everyone, ${all.length}`} act={() => set({ sheet: 'all' })}><b style={`margin:auto;font:800 ${size * 0.34}px/1 ${gab}`}>+{rest}</b></Win>}
    <Win size={size} ink={ink} label="Invite" name="Invite someone" act={() => set({ sheet: 'add' })}><span style="margin:auto;display:flex"><P d={I.add} size={size * 0.44} w={3.200} /></span></Win></div>
}
/** All the windows, for whoever reads with more people than fit in a row. */
export const Crowd = () => { const c = tg.chosen(); return <div style="display:flex;flex-wrap:wrap;gap:18px 8px;padding-top:22px">{everyone(62, c).map((x) => x.draw('#200E2B'))}</div> }
/** Starts without a book, so nothing chosen elsewhere is used by surprise. Books are only added in the Library. */
export const inviteTo = (who: Room['who']) => (shelf().length ? tg.invite('', who) : go('library'))
/** Off to the Library for a book that isn't there yet. */
export const toLibrary = (r?: Room) => { go('library'); say(r ? `Add ${r.copy.title} here, and it joins ${r.who === 'few' ? tg.clubName(r) : 'your shared street'} by itself.` : 'Add a book here first, then share it under Friends.', 7000) }
export const unshared = () => shelf().filter((b) => !tg.sharedOf(b.id)).sort((a, b) => lastUsed(b) - lastUsed(a))
/** Books as buildings, street under street. For choosing one, and for everything you share with somebody. */
export const choosable = () => shelf().filter((b) => { const r = tg.roomOf(b.id); return !r || !tg.pending(r) }).sort((a, b) => lastUsed(b) - lastUsed(a))
export interface Lot { id: string; s: Shape; color: number; title: string; more?: string }
export function Streets({ list, w, cols: most, at, on, high = 132, label }: { list: Lot[]; w: number; cols: number; /** the chosen one, with your charm on it */ at?: string; on: (id: string) => void; high?: number; label: string }) {
  const t = T(), cols = Math.min(most, list.length), z = Math.min(0.6, high / Math.max(...list.map((x) => tallOf(x.s.rows))), (w / cols - 30) / 78), low = list.some((x) => (x.more?.length ?? 0) > 16) ? 104 : list.some((x) => x.more) ? 84 : 62, blank = (cols - (list.length % cols)) % cols
  return <div role="group" aria-label={label} style={`display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));background:${t.sky}`}>{list.map((x) => { const me = at === x.id, roof = ROOFS[x.color % 5]!; return <button key={x.id} type="button" aria-pressed={at === undefined ? undefined : me} aria-label={x.more ? `${x.title}. ${x.more}` : x.title} onClick={() => on(x.id)} style="display:flex;flex-direction:column;min-width:0">
      <span style={`display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:100%;height:${high + 48}px;background:linear-gradient(to top,${t.low} 10%,transparent 70%)`}>{me && <CharmArt size={34} style={`margin-bottom:${roof.up * z - 2}px;transform:translateX(${roof.sit * z}px)`} />}<Tower s={x.s} fill={t.b[x.color]!} roof={x.color} z={z} /></span>
      <span style={`width:100%;height:${low}px;padding:11px 7px 0;background:${t.panel};color:${me ? '#FFE79A' : '#fff'};text-align:center`}><span class="name" lang="en" style={`font-size:${fitName(x.title, w / cols - 16, 15, 2, 12)}px;line-height:1.25;-webkit-line-clamp:2`}>{x.title}</span>{x.more && <span class="two" style="margin-top:4px;font-size:13px;line-height:1.3;color:#E6DDF0">{x.more}</span>}</span></button> })}
    {Array.from({ length: blank }, (_, i) => <span key={i} aria-hidden="true" style="display:block"><i style={`display:block;height:${high + 48}px;background:linear-gradient(to top,${t.low} 10%,transparent 70%)`} /><i style={`display:block;height:${low}px;background:${t.panel}`} /></span>)}</div>
}
export const lotOf = (b: Book): Lot => { const more = tg.whereNow(b.id); return { id: b.id, s: shape(b), color: b.color, title: b.title, ...(more && { more }) } }

// ---- what there is to do in a book
export const askText = (r: Room, n: number) => tg.answersTo(r, n)[0]?.m.quote || ASKS[questionNo(r.id, n, ASKS.length)]!
/** Only what matters now, the newest first. */
function things(r: Room, openPlan: (r: Room) => void): Note[] {
  const b = bookOf(r.book), have = !!b && !b.gone, them = tg.here(r), on = tg.live(r), done = !!b?.finishedAt || b?.status === 'finished', club = r.who === 'few', news = tg.missed(r.book), wait = tg.ahead(r.book), last = tg.lastWords(r), plan = tg.plan(r), out: Note[] = [], gone = tg.others(r).filter((p) => p.left).at(-1), alike = !have && tg.alike(r.copy)
  if (!have) out.push(tg.coming(r) ? { name: `${r.copy.title} is on its way into your Library`, more: 'It’s free, so it’s added for you.' } : { name: `You need ${r.copy.title} too`, more: alike ? 'There’s one in your Library that looks the same.' : 'Books aren’t sent along, only notes. Add your own EPUB or PDF in your Library.' })
  if (on && !them.length && !r.paused && !r.asking && !r.hall && !tg.stood(r) && (!r.pal || gone)) out.push({ name: gone ? 'Invite someone else' : r.gift ? 'Send the gift' : 'Send the invite', more: club ? 'One link for up to seven friends.' : 'One link, for one person.', on: () => tg.invite(r.book) })
  const next = tg.pending(r); if (next) out.push({ c: '#C9B6FF', name: `${them[0]?.name ?? 'Your friend'} is asked about the book club`, more: 'It starts when they say yes. You can also start without them, and they can come later.', acts: [['Don’t wait', () => tg.goAhead(next)]] })
  if (r.paused) out.push({ name: 'This book is paused', more: 'Nothing is sent or received.', on: () => set({ sheet: 'settings' }) })
  if (news.length) out.push({ c: tg.tintOf(r, news[0]!.by).card, name: `${news.length} new ${news.length === 1 ? 'note' : 'notes'} on pages you’ve read`, more: 'Left while you were away', on: () => set({ sheet: 'away' }) })
  if (done && have && (tg.openNotes(r.book).length > 0 || last.open.length > 0)) out.push({ c: '#FFE79A', name: 'Go through it together', more: 'Every note in order, in everyone’s own voice', on: () => { stopSound(); set({ book: r.book, tab: 'replay', ri: 0 }) } })
  if (done && have && tg.others(r).length) out.push({ name: 'Keep it as a file', more: 'All your notes and voices in one page you can save', on: () => void keepsake(r).catch((e) => { if (!/cancel|abort/i.test(String(e))) { console.error(e); say('The file couldn’t be made.') } }) })
  if (wait) out.push({ name: `${wait} ${wait === 1 ? 'note waits' : 'notes wait'} for you further on` })
  if (last.shut) out.push({ name: `${tg.nameOf(r, r.notes.find((n) => n.last)?.by ?? '')} left some last words, for when you finish the book` })
  if (on && have && !done && them.length && !r.paused) {
    const n = askNow(r, S.moments.filter((m) => m.room === r.id && m.ask !== undefined).map((m) => m.ask!)), left = n.waiting.length
    out.push({ c: '#C9B6FF', name: n.mine ? (left ? (left > 1 ? `Waiting for ${left} answers` : `Waiting for ${n.waiting[0]!.name}’s answer`) : club ? 'Everyone has answered' : `${them[0]!.name} has answered too`) : club ? 'A question for the club' : 'A question for you both', more: askText(r, n.n), on: () => set({ sheet: 'ask' }) })
    const far = plan ? Math.round(plan.p * b!.chars) - b!.far : 0, there = plan ? them.filter((p) => p.done || (p.here && !p.here.hid && p.here.f >= plan.p - 0.002)).length + (far <= 0 ? 1 : 0) : 0
    out.push(plan ? { c: '#FFF1D6', name: `Meet at ${plan.label}${tg.by_(plan.day)}`, more: far > 0 ? `You have ${leftText((far * b!.words) / b!.chars).replace('Under', 'under')} to go.${club ? ` ${there} of ${them.length + 1} are there.` : ''}` : there > them.length ? 'You’re all there.' : club ? `${there} of ${them.length + 1} are there.` : `You’re there. ${them[0]!.name} is on the way.`, on: () => openPlan(r) } : { c: '#FFF1D6', name: 'Meet somewhere in the book', more: 'Choose a chapter and a day.', on: () => openPlan(r) })
  }
  return out
}
/** How far you both are in one of your books. */
function between(f: Friend, r: Room): string {
  const b = bookOf(r.book), p = tg.mate(r), them = tg.guests(r)[0]
  if (!f.p) return r.gift ? 'Your gift isn’t opened yet' : 'Your invite isn’t opened yet'; if (r.asking || (tg.live(r) && !tg.here(r).length && r.pal && !p)) return `${f.name} is asked. You can start already.`
  if (f.ended) return `${f.name} doesn’t read with you any more`
  if (b?.status === 'want' && them && them.at < 0.005) return 'Neither of you has started yet'
  return (b?.status === 'finished' && p?.done && tg.here(r).length ? 'You’ve both finished' : '') || [mineAt(b), them ? `${f.name} ${them.at === 1 && them.text === 'Finished' ? 'has finished' : them.text}${them.now ? ' and reading now' : ''}` : p?.here?.hid ? `${f.name} keeps their place private` : p && tg.live(r) && !tg.here(r).length ? `${f.name} has left this book` : p ? `${f.name} hasn’t started` : ''].filter(Boolean).join(', ')
}
const mineAt = (b?: Book) => (!b || b.gone ? '' : b.status === 'finished' ? 'You’ve finished' : b.status === 'want' ? 'You haven’t started' : `You ${pct(b)}%`)
/** How far everyone in a club is in one of its books. */
function amid(r: Room): string { const b = bookOf(r.book), l = tg.guests(r), n = tg.here(r).length; return [mineAt(b), ...l.slice(0, 3).map((g) => `${g.name}\u00a0${g.text === 'Finished' ? 'has finished' : g.text}`), ...(!n ? [r.hall ? 'nobody else has joined this one yet' : 'nobody has joined yet'] : n > Math.min(3, l.length) ? [`${n - Math.min(3, l.length)} ${l.length ? 'more' : n === 1 ? 'other hasn’t started' : 'others haven’t started'}`] : [])].filter(Boolean).join(', ') }
/** The five books you share that were read last, like the five on your own street. The chosen one is always there. */
const front = (f: Group, r: Room) => [...f.rooms].sort((a, b) => Number(b === r) - Number(a === r) || (bookOf(b.book)?.openedAt || b.made) - (bookOf(a.book)?.openedAt || a.made)).slice(0, 5).sort((a, b) => a.made - b.made)

// ---- the noticeboard
interface Note { name: string; more?: string; c?: string; on?: () => void; /** something to answer */ acts?: [name: string, on: () => void][] }
/** Everything that asks for a tap: what a friend would like first, then what there is to do in this book. */
function notes(r: Room, g: Group | undefined, openPlan: (r: Room) => void): Note[] {
  const two = tg.twins(), out: Note[] = [], f = g && !isClub(g) ? g : undefined, away = f?.rooms.find((x) => x === r && tg.stood(x)) ?? f?.rooms.find(tg.stood)
  for (const { in: base, a } of (g?.asks ?? []).slice(0, 2)) {
    const who = tg.nameOf(base, a.by), t = a.copy.title, act: [string, () => void] = [S.going === a.id ? 'Joining…' : matters(base, a) ? 'Take a look' : 'Join', () => sayYes(base, a)]
    out.push({ c: '#C9B6FF', name: a.club === undefined ? (f ? `${who} would like to read ${t} with you` : `${who} added ${t} to the club`) : a.join ? `${who} invites you to ${a.club || 'a book club'}` : `${who} would like to make ${t} a book club`, acts: [act, ['Not now', () => tg.notNow(base, a)]] })
  }
  if (away) out.push({ c: '#FFF1D6', name: `${f!.name} reads ${tg.titleOf(away.copy)} somewhere else now`, more: 'It’s yours alone again. Your notes stay with you.', acts: [['All right', () => tg.release(away)]] })
  if (two && f && two.some((x) => x.all[0] === f.all[0])) out.push({ c: '#FFF1D6', name: `Is this the same ${two[0].name}?`, more: 'Then your books together go on one street.', acts: [['Same person', () => tg.settle(two, true)], ['Two people', () => tg.settle(two, false)]] })
  return g && !g.rooms.length ? out : [...out, ...(tg.stood(r) ? [] : things(r, openPlan))]
}
/** Saying yes changes something: a book moves here, could begin again, or it's a whole club. */
function matters(base: Room, a: Ask) { const b = tg.mineOf(a.copy), had = b && tg.roomOf(b.id); return a.club !== undefined || (!!had && had.who !== 'self') || (base.who === 'few' && !!b && pct(b) > 0) }
/** Says yes right away when there's nothing to decide. Otherwise it says first what would happen. */
export function sayYes(base: Room, a: Ask) { if (S.going) return; if (matters(base, a)) set({ sheet: 'yes', next: a.id, bring: false, afresh: false }); else void tg.joinBook(base, a) }
/** With two in a line, an odd one gets a line to itself, so there's never a hole. */
const lone = (list: Note[], cols: number) => { const l = list.filter((x) => !x.acts); return cols === 2 && l.length % 2 ? list.indexOf(l[0]!) : -1 }
const Pinned = ({ list, tight, cols = 1 }: { list: Note[]; /** on the board */ tight?: boolean; cols?: number }) => <>{list.map((x, i) => { const st = `${tight ? 'min-height:0;border-radius:8px;' : ''}${x.c ? `background:${x.c};color:#200E2B;` : ''}${!tight && (x.acts || lone(list, cols) === i) ? 'grid-column:1/-1;min-height:0;' : ''}`, body = <><span style={`font:700 16px/1.25 ${gab};text-wrap:balance`}>{x.name}</span>{x.more && <span class="two" style="margin-top:4px;font-size:15px;line-height:1.35">{x.more}</span>}</>
  return x.acts ? <section key={x.name} class="thing" style={st}>{body}<div class="row" style="gap:6px;margin:11px 0 0">{x.acts.map(([n, on], i) => <button key={n} class={`tool ${i ? '' : 'main dark'}`} onClick={on}>{n}</button>)}</div></section> : <button key={x.name} class="thing" onClick={x.on} style={st}>{body}</button> })}</>

// ---- the street
export function Friends({ openPlan }: { openPlan: (r: Room) => void }) {
  const f = tg.friends(), clubs = tg.clubs(), c = tg.chosen(), r = c && c.who !== 'self' ? c : f[0]?.last ?? clubs[0]?.last; if (!r) return <><Alone /><Nav /></>
  const crew = r.who === 'few' ? clubs.find((x) => x.all.includes(r)) : undefined, pal = r.who === 'one' ? f.find((x) => x.all.includes(r)) : undefined, g: Group | undefined = pal ?? crew, w = S.W, h = S.H - navH(), full = desk()
  if (g && S.rall) return <><div data-together class="scroll" style={`position:absolute;inset:0 0 ${navH()}px;background:${T().panel}`}><Shelf f={g} w={w} /></div><Nav /></>
  const t = T(), big = w >= 700, wide = w >= 1000, club = crew?.rooms.length === 1, edge = full ? S.B : 0, top = Math.max(S.T, 14), size = big ? 64 : w < 350 ? 46 : 52, pad = big ? 26 : 20, bare = !!g && !g.rooms.length
  const list = g ? front(g, r) : [r], shown = bare ? [] : list, all = notes(r, g, openPlan), cards = all.filter((x) => x.on || x.acts), said = all.filter((x) => !x.on && !x.acts), base = crew ? crew.hall : pal && tg.askIn(pal), n = g?.rooms.length ?? 0, more = n > 4
  // The board stands on the pavement when there's room for it. Otherwise its notes are under the street.
  const board = wide && cards.length > 0 ? 312 : 0, clocks = f.some((x) => clockOf(x.p)) || clubs.some((x) => !fits(x.name, size * (x.them.length > 1 ? 1.75 : 1.4) + 12, 12)), head = top + 54 + size + 13 + 20 + (clocks ? 16 : 0) + (more ? 44 : 0), floor = big ? 62 : 54, bar = big ? 96 + edge : 0
  const cols = w < 350 ? 1 : big ? Math.min(4, Math.max(2, cards.length)) : 2, asks = cards.filter((x) => x.acts).length, est = big ? bar + (board || !cards.length ? 0 : 128) : 94 + asks * 128 + Math.floor((cards.length - asks) / cols) * 100 + (lone(cards, cols) < 0 ? 0 : 76) + (cards.length ? 8 : 0) + said.length * 30 + 58
  const H = Math.round(Math.max(head + (big ? 260 : 224), Math.min(head + (big ? 860 : 470), h - floor - est))), street = w - (board ? board + 34 : 0)
  return <><div data-together class="scroll" style={`--side:${pad}px;position:absolute;inset:0 0 ${navH()}px;background:${t.panel}`}>
    <div class="sky" style={`position:relative;height:${H}px;overflow:hidden;background:${t.sky};color:${t.ink}`}><div aria-hidden="true" class="sky" style={`position:absolute;left:0;right:0;bottom:0;height:190px;background:linear-gradient(to top,${t.low} 55%,transparent)`} /><Sun w={w} down={big && S.time ? 0 : Math.max(0, head + (big ? 24 : 6) - (w >= 560 ? Math.min(t.y, S.H * 0.16) : (t.y * w) / 390) - S.T / 2)} /><Alive /><City w={w} fill={t.far} />
      <header style={`position:absolute;z-index:1;left:0;right:0;top:${top}px`}><div class="row" style={`height:54px;padding:0 ${big ? 22 : 12}px 0 ${full ? 8 : pad}px;gap:6px`}>{full && <Icon label="Back to your Library" d={I.back} on={() => void back()} />}<h1 class="grow" style={`font-size:${big ? 36 : w < 350 ? 28 : 34}px`}>Friends</h1><Pair r={r} g={g} w={w} /></div>
        <div style={`padding:9px ${pad - 7}px 0`}><Windows w={w - (pad - 7) * 2} size={size} ink={t.ink} now={r} /></div>
        {more && <div class="row" style={`height:44px;margin-top:${clocks ? 2 : 4}px;padding:0 ${pad}px;gap:18px`}><button class="row" onClick={() => set({ rall: true })} style="height:44px;font-weight:700;gap:3px">All {n} books<P d={I.next} size={15} w={4} /></button></div>}</header>
      {club ? <Around r={r} w={street} H={H} head={head} big={big} /> : <Row key={g!.all[0]!.id} f={g!} r={r} list={shown} w={street} H={H} head={head} big={big} plot={!!base && n < 5} />}
      {board > 0 && <div style={`position:absolute;right:34px;bottom:0;width:${board}px`}><i aria-hidden="true" style={`position:absolute;left:34px;bottom:0;width:9px;height:70px;background:${t.panel}`} /><i aria-hidden="true" style={`position:absolute;right:34px;bottom:0;width:9px;height:70px;background:${t.panel}`} /><div data-board class="scroll" style={`position:relative;margin-bottom:44px;max-height:${H - head - 70}px;padding:12px;border-radius:12px;background:${t.panel};color:#fff;display:flex;flex-direction:column;gap:9px`}><Pinned list={cards} tight /></div></div>}</div>
    {club ? <Names list={[r]} r={r} w={street} floor={floor} big={big} /> : <Names list={shown} r={r} w={street} floor={floor} big={big} plot={!!base && n < 5} news={pal?.tint ?? '#C9B6FF'} />}
    <About r={r} g={g} big={big} low={bar} edge={edge} said={said} />
    {!board && cards.length > 0 && <div style={`display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:9px;padding:${big ? 16 : 2}px var(--side) ${big ? 20 + edge : 6}px`}><Pinned list={cards} cols={cols} /></div>}
    {!big && <><Said list={said} /><div class="row" style="flex-wrap:wrap;padding:2px calc(var(--side) - 13px) 10px">{ways(r, g).map(([name, on]) => <button key={name} class="tool" style="height:46px" onClick={on}>{name}</button>)}</div></>}
  </div><Nav /></>
}
const Said = ({ list }: { list: Note[] }) => <>{list.map((x) => <p key={x.name} style={`padding:4px var(--side);font-size:15px;line-height:1.4;${soft}`}>{x.name}.{x.more && ` ${x.more}`}</p>)}</>
/** The two of you, or the whole club, in the top corner. That's where a friendship or a club is looked after. */
function Pair({ r, g, w }: { r: Room; g?: Group; w: number }) {
  if (!g || (!isClub(g) && !g.p)) return null; const big = w >= 700, club = isClub(g), l = club ? g.them : [g], room = big ? 260 : w < 350 ? 60 : 128, text = !club ? `You and ${g.name}` : l.length ? `${l.length + 1} readers` : 'Just you', tag = fits(text, room, 15) ? text : club ? `${l.length + 1}` : 'You two', who = l
  return <button data-pair class="row" aria-label={`${text}. What you share`} onClick={() => set({ rsel: r.id, sheet: 'settings' })} style={`flex:none;height:44px;padding:0 14px 0 9px;gap:8px;border-radius:22px;background:color-mix(in srgb,currentColor 14%,transparent);font:700 15px/1 ${gab};white-space:nowrap`}><span aria-hidden="true" class="row" style="align-items:flex-end"><CharmArt size={27} />{who.slice(0, 2).map((p, i) => <CharmArt key={i} of={p} size={27} style="margin-left:-6px" />)}</span>{tag}</button>
}
/** Where each building stands. Always five plots wide, like the street at home, so the buildings are as big as they are there. */
const plots = (w: number, n: number, big: boolean) => { const col = Math.min(Math.min(w - (big ? 40 : 12), 940) / 5, big ? 190 : 100), wider = Math.min(1.35, 5 / Math.max(n, 3.700)); return { col: col * wider, left: (w - n * col * wider) / 2 } }
/** The books you share with one friend. Your charm is on the chosen one, and your friend stands outside each at the floor they've reached. */
function Row({ f, r, list, w, H, head, big, plot }: { f: Group; r: Room; list: Room[]; w: number; H: number; head: number; big: boolean; /** a place for the next book */ plot: boolean }) {
  const t = T(), { col, left } = plots(w, list.length + Number(plot), big), out = list.map((x) => tg.guests(x)), shapes = list.map(shapeOf), some = out.some((l) => l.length), gs = Math.max(19, Math.min(big ? 42 : 28, col * (big ? 0.24 : 0.3))), arm = reach(gs), air = big ? 24 : Math.max(9, col * 0.14)
  const tall = Math.max(150, ...shapes.map((s) => tallOf(s.rows))), z = Math.min((col * (big ? 0.62 : 0.72)) / 78, some ? (col - arm - air) / 78 : 9, (H - head - 14) / (tall + 62)), bw = 78 * z, xOf = (i: number) => (col - bw - (out[i]?.length ? arm : 0)) / 2, sit = Math.max(30, Math.min(60, bw * 0.74)), at = list.indexOf(r), roof = ROOFS[at < 0 ? 0 : colorOf(r)]!, plan = at >= 0 && big && tg.plan(r), other = isClub(f) ? f.them[0] : f.p && f, share = isClub(f) ? 'Add a book' : 'Share a book'
  return <div role="group" data-club={isClub(f) || undefined} aria-label={isClub(f) ? `The books of ${f.name}` : `The library you share with ${f.name}`} style="position:absolute;inset:0">
    {list.map((x, i) => { const y = shapes[i]!, on = x === r, title = tg.titleOf(x.copy); return <button key={x.id} class="grow-up" aria-label={`${title}${out[i]!.map((q) => `, ${q.name} ${q.text}`).join('')}`} aria-pressed={on} onClick={() => { stopSound(); if (on && bookOf(x.book)) openBook(x.book); else set({ rsel: x.id }) }} style={`--late:${i * 60}ms;position:absolute;left:${left + i * col + xOf(i)}px;bottom:0;width:${bw}px;height:${tallOf(y.rows) * z}px;color:#fff`}><Tower s={y} fill={t.b[colorOf(x)]!} roof={colorOf(x)} z={z} /><Guests list={out[i]!} x={bw + 1} rows={y.rows} z={z} size={gs} /></button> })}
    {plan && <Flag x={left + at * col + xOf(at)} up={(DOOR + plan.p * (shapes[at]!.rows - 0.4) * PITCH) * z} z={Math.min(1, z)} />}
    {plot && <button class="grow-up" aria-label={share} onClick={openNext} style={`--late:${list.length * 60}ms;position:absolute;left:${left + list.length * col + (col - bw) / 2}px;bottom:0`}><Plot w={bw} h={(list.length ? tallOf(4) : tallOf(7)) * z} ink={t.ink} plus /></button>}
    {at >= 0 ? <span aria-hidden="true" class="grow-up" style={`position:absolute;left:${left + at * col + xOf(at) + bw / 2 + roof.sit * z - sit / 2}px;bottom:${(tallOf(shapes[at]!.rows) + roof.up) * z - 2}px;pointer-events:none;transition:left .5s cubic-bezier(.5,0,.3,1),bottom .5s cubic-bezier(.3,1.5,.5,1)`}><CharmArt size={sit} /></span>
      : other && <><span aria-hidden="true" class="grow-up" style={`position:absolute;right:calc(50% + ${bw / 2 + 14 + (S.W - w) / 2}px);bottom:-2px`}><CharmArt size={big ? 84 : 62} /></span><span aria-hidden="true" class="grow-up" style={`position:absolute;left:${w / 2 + bw / 2 + 14}px;bottom:-2px`}><CharmArt of={other} size={big ? 84 : 62} style="transform:scaleX(-1)" /></span></>}</div>
}
/** A flag at the floor where everyone meets. */
const Flag = ({ x, up, z }: { x: number; up: number; z: number }) => <svg data-flag aria-hidden="true" width={30 * z} height={34 * z} viewBox="0 0 30 34" style={`position:absolute;left:${x - 30 * z}px;bottom:${up}px;overflow:visible;pointer-events:none`}><path d="M5 0h3v34H5zM5 30h25v3H5z" fill="#fff" /><path d="M5 1L-14 8 5 15z" fill="#FF5470" /></svg>
/** What the buildings are called, on the pavement. */
/** Opens the choice of books to share here. */
const openNext = () => set({ sheet: 'next', next: '', way: '', bring: false, afresh: false })
function Names({ list, r, w, floor, big, plot, news }: { list: Room[]; r: Room; w: number; floor: number; big: boolean; plot?: boolean; news?: string }) {
  const { col, left } = plots(w, list.length + Number(!!plot), big), one = !plot && list.length === 1, wide = one ? Math.min(w - 40, 420) : col, x0 = one ? (w - wide) / 2 : left
  return <div style={`position:relative;height:${floor}px`}>{list.map((x, i) => { const on = x === r, title = tg.titleOf(x.copy); return <button key={x.id} tabIndex={-1} aria-hidden="true" onClick={() => { stopSound(); set({ rsel: x.id }) }} style={`position:absolute;left:${x0 + i * wide}px;top:0;width:${wide}px;height:100%;padding:14px ${big ? 10 : 3}px 0;display:flex;justify-content:center;align-items:flex-start;color:${on ? '#FFE79A' : 'rgba(255,255,255,.82)'}`}><span class="name" lang="en" style={`font-size:${fitName(title, wide - (big ? 20 : 8), big ? 16 : 14, 2, 12)}px;line-height:1.25;-webkit-line-clamp:2`}>{title}</span>{news && tg.missed(x.book).length > 0 && <i data-news style={`position:absolute;left:50%;top:-6px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:${news};box-shadow:0 0 0 2px ${T().panel}`} />}</button> })}
    {plot && <button tabIndex={-1} aria-hidden="true" onClick={openNext} style={`position:absolute;left:${left + list.length * col}px;top:0;width:${col}px;height:100%;padding:14px 3px 0;display:flex;justify-content:center;align-items:flex-start`}><span class="name" style={`font-size:${big ? 16 : 14}px`}>{r.who === 'few' ? 'Add a book' : 'Share a book'}</span></button>}</div>
}
/** A club's book. It's the same building as in your Library, with everyone else outside it at their own floor, on both sides. */
function Around({ r, w, H, head, big }: { r: Room; w: number; H: number; head: number; big: boolean }) {
  const t = T(), s = shapeOf(r), tall = tallOf(s.rows), col = colorOf(r), roof = ROOFS[col]!, z = Math.min(big ? 1.8 : 1.2, (H - head - 14) / (tall + 62)), bw = 78 * z, x0 = (w - bw) / 2, sit = Math.max(34, Math.min(60, bw * 0.74)), gs = big ? 46 : 32, need = big ? 62 : 46, side = Math.min(x0 - 12, 250), b = bookOf(r.book), all = tg.guests(r), plan = tg.plan(r)
  // Whoever hasn't got a place yet stands at the bottom. People take turns left and right, so two on one floor never crowd each other.
  const folk: Guest[] = [...tg.here(r).map((p) => all.find((g) => g.id === p.id) ?? { id: p.id, name: p.name || 'Joining…', charm: p.charm, look: p.look, tint: tg.tintOf(r, p.id).card, at: 0, now: tg.readingNow(p, Date.now()), text: p.here?.hid ? 'Private' : 'Not started' })].sort((a, q) => q.at - a.at), sides = [folk.filter((_, i) => i % 2 === 1), folk.filter((_, i) => i % 2 === 0)]
  const roofY = floorAt(1, s.rows, z), meetY = plan ? (DOOR + plan.p * (s.rows - 0.4) * PITCH) * z : 0, lift = (l: Guest[], meet: boolean) => apart([...l.map((g) => floorAt(g.at, s.rows, z)), ...(meet ? [meetY] : [])], need, Math.max(roofY, need * (l.length + (meet ? 1 : 0) - 1))), ups = [lift(sides[0]!, !!plan), lift(sides[1]!, false)], label = side - gs * 0.72 - (big ? 14 : 8), said = `font:700 ${big ? 17 : 15}px/1.25 ${gab}`
  return <div role="group" data-club aria-label={tg.clubName(r)} style="position:absolute;inset:0"><button key={r.id} class="grow-up" aria-label={`${tg.titleOf(r.copy)}${folk.map((q) => `, ${q.name} ${q.text}`).join('')}`} aria-pressed="true" onClick={() => b && !b.gone && openBook(b.id)} style={`position:absolute;left:${x0}px;bottom:0;width:${bw}px;height:${tall * z}px;color:#fff`}><Tower s={s} fill={t.b[col]!} roof={col} z={z} /></button>
    <div aria-hidden="true" class="grow-up" style={`position:absolute;left:${x0}px;bottom:0;width:${bw}px;height:${tall * z}px;pointer-events:none`}><span style={`position:absolute;left:${bw / 2 + roof.sit * z - sit / 2}px;bottom:${(tall + roof.up) * z - 2}px`}><CharmArt size={sit} /></span>
      {sides.map((l, k) => l.map((g, i) => <><Ledged key={g.id} g={g} size={gs} left={!k} x={k ? bw + 1 : -1} up={ups[k]![i]!} /><div key={`${g.id}t`} data-guest-name style={`position:absolute;${k ? 'left' : 'right'}:${bw + 1 + gs * 0.72 + (big ? 14 : 8)}px;bottom:${ups[k]![i]! + (big ? 1 : -2)}px;width:${label}px;text-align:${k ? 'left' : 'right'};transition:bottom 1.1s cubic-bezier(.4,0,.2,1);${said}`}><span class="cut" style={`display:block;font-size:${Math.max(12, fitName(g.name, label, big ? 17 : 15, 1))}px`}>{g.name}</span><span class="cut" style="display:block;font-weight:600">{g.text}</span></div></>))}
      {plan && <><Flag x={0} up={ups[0]!.at(-1)!} z={big ? 1 : 0.8} /><div style={`position:absolute;right:${bw + (big ? 58 : 46)}px;bottom:${ups[0]!.at(-1)! - 1}px;width:${side - (big ? 58 : 46)}px;text-align:right;${said}`}>Meet here</div></>}</div></div>
}
/** The quiet ways out and on, next to the book they're about. */
function ways(r: Room, g?: Group): [string, () => void][] {
  const b = bookOf(r.book), have = !!b && !b.gone, on = tg.live(r), them = tg.here(r), gone = !them.length && tg.others(r).some((p) => p.left || p.moved), out: [string, () => void][] = []; if (g && !g.rooms.length) return isClub(g) ? [['Leave the club', () => set({ rsel: r.id, sheet: 'over' })]] : out
  if (g && isClub(g)) {
    const n = g.rooms.length; if (g.hall && (n === 1 || n > 4)) out.push(['Add a book', openNext]); if (g.hall && tg.seatsLeft(g.hall) > 0 && g.them.length) out.push(['Invite more', () => tg.inviteMore(g.hall!)])
    out.push(n > 1 ? ['Stop reading it', () => set({ rsel: r.id, sheet: 'leave' })] : ['Leave the club', () => set({ rsel: r.id, sheet: 'over' })]); return out
  }
  const wait = tg.pending(r); if (tg.stood(r)) return out
  if (have && on && !gone) out.push(wait ? ['Don’t make it a club', () => tg.callOff(wait)] : ['Make it a book club', () => void tg.makeClub(r.book)])
  out.push(gone || !on ? ['Remove', () => tg.putAway(r)] : [them.length ? 'Stop sharing' : 'Take it back', () => set({ rsel: r.id, sheet: 'leave' })]); return out
}
/** The book your charm is on, in the same bar as in the Library: how far everyone is, and the way in. */
function About({ r, g, big, low, edge, said }: { r: Room; g?: Group; big: boolean; low: number; edge: number; said: Note[] }) {
  const b = bookOf(r.book), have = !!b && !b.gone, line = `padding:0 var(--side);border-top:1px solid rgba(255,255,255,.1)`
  if (g && !g.rooms.length) { const base = isClub(g) ? g.hall : tg.askIn(g); return <div class="row" style={`${line};min-height:${big ? low : 96}px;padding-bottom:${edge}px;gap:16px`}><div class="grow"><h2 style="font-size:21px;line-height:1.2">{isClub(g) ? 'What will the club read next?' : 'What will you two read next?'}</h2><p style={`margin-top:4px;font-size:15px;${soft}`}>{isClub(g) ? 'Everyone in it can join with one tap.' : base ? `${g.name} joins with one tap.` : `${g.name} isn’t reading with you any more.`}</p></div>{base && <button class="mid" onClick={openNext}>{isClub(g) ? 'Add a book' : 'Share a book'}</button>}</div> }
  const coming = !have && tg.coming(r), alike = !have && tg.alike(r.copy), some = !have && !alike && unshared().length > 0, main = have ? readName(b!) : coming ? 'One moment…' : alike ? 'Use my copy' : some ? 'Choose my copy' : 'Go to my Library', act = () => (have ? openBook(b!.id) : alike ? tg.useBook(r, alike) : some ? set({ sheet: 'copy', next: '' }) : toLibrary(r)), them = tg.here(r), plan = tg.plan(r)
  const how = g && !isClub(g) ? between(g, r) : g && g.rooms.length > 1 ? amid(r) : !them.length ? 'Nobody has joined yet' : [mineAt(b), plan ? `to ${plan.label}${tg.by_(plan.day)}` : `with ${them.length > 1 ? `${them.length} others` : them[0]!.name || 'one other'}`].filter(Boolean).join(', ')
  return <section aria-label={r.copy.title} class="row" style={`${line};min-height:${big ? low : 88}px;padding-top:${big ? 14 : 12}px;padding-bottom:${(big ? 14 : 10) + edge}px;gap:${big ? 24 : 14}px`}><div class="grow"><h2 class="two" style={`font-size:${big ? 22 : 21}px;line-height:1.2`}>{tg.titleOf(r.copy)}</h2><p style={`margin-top:4px;font-size:15px;line-height:1.35;${soft}`}>{[how, ...(big ? said.map((x) => `${x.name}${x.more ? `. ${x.more}` : ''}`) : [])].filter(Boolean).join('. ')}</p></div>
    {big && <div class="row" style="flex:none;gap:2px">{ways(r, g).map(([name, on]) => <button key={name} class="tool" onClick={on}>{name}</button>)}</div>}<button class="mid" disabled={coming} style={big ? 'padding:0 26px' : ''} onClick={act}>{main}</button></section>
}
/** Everything you two share. */
function Shelf({ f, w }: { f: Group; w: number }) {
  const cols = Math.max(3, Math.min(6, Math.floor(w / 150))), n = f.rooms.length, big = w >= 700, club = isClub(f), title = `${n} ${n === 1 ? 'book' : 'books'} ${club ? 'in' : 'with'} ${f.name}`, can = club ? f.hall : tg.askIn(f), word = club ? 'Add a book' : 'Share a book'
  return <><div class="row" style={`height:${56 + Math.max(S.T, 14)}px;padding:${Math.max(S.T, 14)}px 14px 0 6px;gap:4px`}><Icon label="Back to the street" d={I.back} on={() => void back()} /><h1 class="cut grow" style={`font-size:${fitName(title, w - 80, big ? 34 : 30, 1, 18)}px`}>{title}</h1>{can && big && <button class="tool" onClick={openNext}><P d={I.add} size={18} />{word}</button>}</div><div style="height:8px" />
    <Streets label="Books you share" w={w} cols={cols} high={big ? 190 : 140} list={[...f.rooms].reverse().map((r) => ({ id: r.id, s: shapeOf(r), color: colorOf(r), title: tg.titleOf(r.copy), more: club ? amid(r) : between(f, r) }))} on={(id) => { stopSound(); set({ rsel: id, rall: false }) }} />{can && !big && <div style="padding:18px 22px 24px"><button class="big" onClick={openNext}>{word}</button></div>}</>
}

/** Nobody to read with yet. Your own building, with an empty ledge where a friend would stand. */
function Alone() {
  const t = T(), full = desk(), big = S.W >= 700, edge = full ? S.B : 0, w = S.W, top = Math.max(S.T, 14), h = S.H - navH(), b = [...shelf()].sort((a, c) => lastUsed(c) - lastUsed(a))[0], low = big ? 116 + edge : 318, H = Math.max(320, h - low), rows = b ? shape(b).rows : 8, n = rows * 3, k = Math.round(n * 0.45)
  const s: Shape = b ? shape(b) : { n, rows, done: k, dark: Array.from({ length: n - k }, (_, i) => pane(i + k, rows)).join(''), lit: Array.from({ length: k }, (_, i) => pane(i, rows)).join(''), pink: '', fresh: '', part: '', all: '', theirs: [], mail: [] }, col = b?.color ?? 1, roof = ROOFS[col]!, tall = tallOf(rows), z = Math.min(big ? 1.5 : 1.2, (H - top - 100) / (tall + 62)), bw = 78 * z, x0 = w / 2 - bw * (big ? 0.5 : 0.8), sit = Math.max(34, Math.min(62, bw * 0.76)), gs = big ? 62 : 48, up = floorAt(0.62, rows, z)
  const more: [string, () => void][] = [...(b ? [['Start a book club', () => inviteTo('few')] as [string, () => void]] : []), ['I have an invite', () => set({ sheet: 'paste', paste: '' })]], main = b ? 'Invite a friend' : 'Go to my Library'
  return <div class="scroll" style={`position:absolute;inset:0 0 ${navH()}px;background:${t.panel}`}><div class="sky" style={`position:relative;height:${H}px;overflow:hidden;background:${t.sky};color:${t.ink}`}><div aria-hidden="true" class="sky" style={`position:absolute;left:0;right:0;bottom:0;height:190px;background:linear-gradient(to top,${t.low} 55%,transparent)`} /><Sun w={w} /><Alive /><City w={w} fill={t.far} />
      <div style={`position:absolute;left:0;right:0;top:${top}px`}><Head title="Friends" back={full ? () => go('library') : undefined} /></div>
      <div aria-hidden="true" class="grow-up" style={`position:absolute;left:${x0}px;bottom:0;width:${bw}px;height:${tall * z}px`}><Tower s={s} fill={t.b[col]!} roof={col} z={z} /><span style={`position:absolute;left:${bw / 2 + roof.sit * z - sit / 2}px;bottom:${(tall + roof.up) * z - 2}px`}><CharmArt size={sit} /></span>
        <svg width={gs} height={gs} viewBox="-3 -3 54 54" style={`position:absolute;left:${bw + 4}px;bottom:${up + 3}px;overflow:visible`} fill="none"><path d="M14 48c-2-14 2-20 10-21l-2-15 7 5h7l7-5-1 14c-1 6-4 8-4 11l1 11z" fill="#fff" fill-opacity=".4" stroke={t.ink} stroke-width="2.200" stroke-dasharray="5 4" stroke-linejoin="round" /></svg><i style={`position:absolute;left:${bw}px;bottom:${up - 4}px;width:${gs}px;height:6px;border-radius:0 2px 2px 0;background:#8FE3C8`} /><span style={`position:absolute;left:${bw + gs + 14}px;bottom:${up}px;width:${big ? 200 : Math.min(130, w - x0 - bw - gs - 24)}px;font:700 ${big ? 18 : 16}px/1.25 ${gab}`}>A friend stands here, at their own floor</span></div></div>
    {big ? <div class="row" style={`min-height:${low}px;padding:14px 26px ${14 + edge}px;gap:24px`}><div class="grow"><h2 style="font-size:24px">Read a book with someone</h2><p style={`margin-top:5px;font-size:16px;${soft}`}>Leave each other notes on the lines. They open when the other one gets there.</p></div><div class="row" style="flex:none;gap:2px">{more.map(([n, on]) => <button key={n} class="tool" onClick={on}>{n}</button>)}</div><button class="mid" style="padding:0 26px" onClick={() => inviteTo('one')}>{main}</button></div>
      : <div style="padding:22px 22px 14px"><h2 style="font-size:24px">Read a book with someone</h2><p style={`margin:7px 0 18px;font-size:16px;line-height:1.4;${soft}`}>Leave each other notes on the lines. They open when the other one gets there.</p><button class="big" onClick={() => inviteTo('one')}>{main}</button><div class="row" style="justify-content:center;margin-top:8px">{more.map(([n, on]) => <button key={n} class="tool" style="height:46px" onClick={on}>{n}</button>)}</div></div>}</div>
}

// ---- on the street at home
/** What a shared book says under its title: with whom, in their colour. */
export function mateWord(b: Book, room: number, size: number): [string, string] | null {
  const r = tg.sharedOf(b.id); if (!r) return null; if (r.who === 'few') return [fits('book club', room, size) ? 'book club' : 'club', '#C9B6FF']
  const p = tg.here(r)[0]; return p?.name ? [fits(`with ${p.name}`, room, size) ? `with ${p.name}` : p.name, tg.tintOf(r, p.id).card] : null
}
/** How it's going, in a few words. */
export function mateLine(b: Book): string {
  const r = tg.sharedOf(b.id); if (!r || r.paused) return ''; const all = tg.guests(r), now = all.filter((g) => g.now), g = all[0], plan = tg.plan(r)
  if (now.length) return now.length > 2 ? `${now.length} friends are reading now` : `${named(now.map((x) => x.name))} ${now.length > 1 ? 'are' : 'is'} reading now`
  if (r.who === 'few') return plan ? `The club meets at ${plan.label}` : ''; if (!g || b.status === 'want') return ''
  if (g.text === 'Finished') return b.status === 'finished' ? `${g.name} has finished it too` : `${g.name} has finished it`; if (b.status === 'finished') return `${g.name} is at ${g.text}`
  const d = Math.round(100 * g.at) - pct(b); return d > 1 ? `${g.name} is ahead of you` : d < -1 ? `You’re ahead of ${g.name}` : `Side by side with ${g.name}`
}
/** Your friends at their windows, at the top of the Library. A window is lit while its friend is reading. */
export function Faces() {
  if (!tg.CAN) return null; const big = desk(), f = tg.friends(), met = f.filter((x) => x.p), clubs = tg.clubs(), open = goFriends
  if (!f.length && !clubs.length) return big ? <button class="row" onClick={open} style="height:44px"><span class="help">Read with friends</span></button> : null
  // Small phones have the Friends tab for this
  if (!big && (S.W < 350 || !met.length)) return null
  const n = big ? 34 : 27, news = tg.waiting(), hot = met.find((x) => x.now), ask = met.find((x) => x.asks.length), word = !big || S.W < 1180 ? '' : hot ? `${hot.name} is reading` : ask ? `${ask.name} has a book for you` : news ? `${news} new` : ''
  return <button class="row" aria-label={`Your friends: ${named(met.map((x) => x.name), 3) || 'nobody yet'}${hot ? `. ${hot.name} is reading now` : ''}`} onClick={open} style={`flex:none;height:44px;gap:9px;font-weight:700;white-space:nowrap${big ? '' : ';margin-left:auto'}`}>{big ? (met.length ? 'Your friends' : clubs.length ? 'Your book club' : 'Your invite') : 'Friends'}
    {met.length > 0 && <span aria-hidden="true" style="display:flex;gap:3px">{met.slice(0, big || S.W >= 385 ? 3 : 2).map((x) => <span data-face style={`display:flex;align-items:flex-end;justify-content:center;width:${n}px;height:${n}px;border-radius:3px;overflow:hidden;background:${x.now ? '#FFE79A' : 'color-mix(in srgb,currentColor 26%,transparent)'}`}><CharmArt of={x} size={n - 3} style="margin-bottom:-1px" /></span>)}</span>}{word && <span style="font-weight:600">{word}</span>}</button>
}
