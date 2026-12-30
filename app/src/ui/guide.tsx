// How to use Storeys, told as a building. Every floor is one part of the app, with something to try, and lights up once it's been visited.
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { S, T, bars, canFull, closeGuide, desk, openGuide } from '../app'
import { CAN_LINK, DEVICE, KEPT, TAP, TOUCH, isPhone } from '../store'
import { TINTS } from '../circle'
import { PLAY, THEMES, pane } from '../theme'
import { CAN, charmList } from '../together'
import { CharmArt, Glyph, Head, I, P, charmOf, type Shape } from './bits'
import { Ledged, Tower as House, floorAt, tallOf } from './tower'

const tap = TAP.toLowerCase()
/** A building for the pictures. Windows fill from the bottom up. */
const Tower = ({ rows, on = 0, pink = -1, color, z = 0.62 }: { rows: number; on?: number; pink?: number; color: string; z?: number }) => { const h = rows * 20 + 24; return <svg aria-hidden="true" width={78 * z} height={h * z} viewBox={`0 0 78 ${h}`} style="display:block"><path d={`M0 0h78v${h}H0z`} fill={color} />{Array.from({ length: rows * 3 }, (_, i) => <rect x={12 + (i % 3) * 20} y={h - 24 - Math.floor(i / 3) * 20 - 10} width="14" height="14" rx="1.5" fill={i === pink && i < on ? '#FF5470' : i < on ? '#FFE79A' : 'rgba(255,255,255,.18)'} style="transition:fill .3s" />)}</svg> }
/** Sky above, the ground with the buttons below. */
const Scene = ({ children, foot }: { children: ComponentChildren; foot: ComponentChildren }) => { const t = T(); return <div class="scene" style={`background:${t.sky};color:${t.ink}`}><div aria-hidden="true" style={`position:absolute;left:0;right:0;bottom:64px;height:60px;background:linear-gradient(to top,${t.low},transparent)`} /><div style="position:absolute;inset:0 0 64px">{children}</div><div class="row" style={`position:absolute;left:0;right:0;bottom:0;height:64px;padding:0 8px;gap:${S.W < 380 ? 5 : 8}px;justify-content:center;background:color-mix(in srgb,${t.panel} 82%,#000);color:#fff`}>{foot}</div></div> }
const Pick = ({ of, at, on }: { of: string[]; at: number; on: (i: number) => void }) => <>{of.map((x, i) => <button class="chip" aria-pressed={i === at} onClick={() => on(i)}>{x}</button>)}</>
const stand = (left: string, extra = '') => `position:absolute;bottom:0;left:${left};${extra}`

function Grow() {
  const [k, to] = useState(1), rows = [4, 8, 13][k]!, h = (rows * 20 + 24) * 0.62
  return <Scene foot={<Pick of={['A short book', 'A novel', 'An epic']} at={k} on={to} />}><div style={stand('50%', `margin-left:-24px;height:${h}px;overflow:hidden;transition:height .7s cubic-bezier(.3,1.25,.5,1)`)}><Tower rows={rows} color={T().b[k]!} /></div><p style={`position:absolute;left:18px;top:16px;font-weight:700`}>{rows * 3} windows</p></Scene>
}
function Light() {
  const [n, to] = useState(4), done = n >= 18
  return <Scene foot={<button class="mid" onClick={() => to(done ? 0 : n + 1)}>{done ? 'Read it again' : 'Turn the page'}</button>}>
    <button tabIndex={-1} aria-hidden="true" onClick={() => to(done ? 0 : n + 1)} style={stand('calc(50% - 128px)', 'bottom:18px;width:104px;height:122px;padding:13px 12px;overflow:hidden;border-radius:6px;background:#fff;box-shadow:0 4px 14px rgba(20,8,30,.2)')}>{Array.from({ length: 8 }, (_, i) => <i key={`${n} ${i}`} style={`display:block;height:4px;margin-bottom:8px;border-radius:2px;width:${[100, 96, 100, 62, 100, 92, 100, 98, 40][(i + n * 4) % 9]}%;background:${i === 4 && n === 7 ? '#FF5470' : '#B9B3C4'}`} />)}</button>
    <div style={stand('calc(50% + 46px)')}><Tower rows={6} on={n} pink={6} color={T().b[1]!} z={0.95} /></div><p role="status" style="position:absolute;left:18px;top:14px;font-weight:700">{done ? 'Finished! Every window is lit.' : n > 6 ? 'Pink holds something you said' : `${n} of 18 windows lit`}</p></Scene>
}
function Say() {
  const [open, to] = useState(false), dim = `transition:opacity .3s;opacity:${open ? 0.3 : 1}`
  return <Scene foot={<button class="mid" onClick={() => to(!open)}>{open ? 'Back to the page' : 'Open the moment'}</button>}><div style="position:absolute;left:50%;top:14px;bottom:0;width:min(330px,calc(100% - 28px));transform:translateX(-50%);padding:18px 18px 0;border-radius:10px 10px 0 0;background:#fff;color:#12213A;font:400 16px/1.6 'Gentium Book Plus',serif;overflow:hidden">
    {S.W >= 380 && <span style={dim}>Let us consider the way in which we spend our lives. </span>}<span style={`border-bottom:3px solid #FF5470;${open ? 'background:#DDD0FF' : ''}`}>I went to the woods because I wished to live deliberately.</span> <button aria-label="Open the moment" onClick={() => to(!open)} style="width:22px;height:22px;border-radius:50%;background:#E0224A;color:#fff;vertical-align:-5px;display:inline-flex;align-items:center;justify-content:center"><Glyph size={12} d={PLAY} /></button><span style={dim}> I wanted to live deep and suck out all the marrow of life, and to know it by experience.</span>
    {open && <div class="tied under" style={`left:14px;right:14px;top:${S.W < 380 ? 84 : 104}px;flex-direction:row;align-items:center;gap:12px;padding:10px 12px;font:600 15px/1.3 Gabarito,sans-serif`}><span class="red" aria-hidden="true" style="flex:none;width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center"><Glyph size={20} d={PLAY} /></span>He isn’t hiding from life. He’s paying attention to it.</div>}</div></Scene>
}
function Comic() {
  const [k, to] = useState(-1), box = [[0, 0, 118, 74], [122, 0, 78, 74], [0, 78, 78, 72], [82, 78, 118, 72]] as const, p = k < 0 ? null : box[k]!, z = p ? Math.min(250 / p[2], 158 / p[3]) : 1.06, x = p ? p[0] + p[2] / 2 : 100, y = p ? p[1] + p[3] / 2 : 75
  return <Scene foot={<button class="mid" onClick={() => to(k > 2 ? -1 : k + 1)}>{k < 0 ? 'Go panel by panel' : k > 2 ? 'See the whole page' : 'Next panel'}</button>}><div style="position:absolute;inset:0;overflow:hidden;background:#17101F"><svg role="img" aria-label="A comic page with four panels" width="200" height="150" viewBox="0 0 200 150" style={`position:absolute;left:50%;top:50%;margin:-75px 0 0 -100px;overflow:visible;transform-origin:${x}px ${y}px;transform:translate(${100 - x}px,${75 - y}px) scale(${z});transition:transform .5s cubic-bezier(.4,0,.2,1)`}>
    <path d="M0 0h118v74H0z" fill="#FF8E6E" /><circle cx="86" cy="30" r="15" fill="#FFE45C" /><path d="M0 74V52h18V36h22v20h16V44h20v30z" fill="#4B1F70" /><path d="M122 0h78v74h-78z" fill="#58BCEB" /><path d="M150 74V44a12 12 0 0 1 24 0v30z" fill="#A3315F" /><circle cx="162" cy="30" r="10" fill="#FFD9B8" /><path d="M172 6h22v13h-14l-6 6v-6h-2z" fill="#fff" /><path d="M176 11h14M176 15h9" stroke="#200E2B" stroke-width="1.6" />
    <path d="M0 78h78v72H0z" fill="#FFE79A" /><path d="M12 150l10-44h34l10 44z" fill="#12646E" /><circle cx="39" cy="98" r="13" fill="#C98B5E" /><path d="M34 98h2M43 98h2" stroke="#200E2B" stroke-width="3" /><path d="M82 78h118v72H82z" fill="#10163A" /><path d="M100 150v-46h26v46zM134 150v-60h26v60zM168 150v-34h22v34z" fill="#553592" /><path d="M106 110h5v5h-5zM116 122h5v5h-5zM140 98h5v5h-5zM150 98h5v5h-5zM140 112h5v5h-5zM174 122h5v5h-5z" fill="#FFE79A" />{p && box.map((q, i) => i !== k && <path d={`M${q[0]} ${q[1]}h${q[2]}v${q[3]}h-${q[2]}z`} fill="#17101F" opacity=".7" />)}</svg></div></Scene>
}
function Seek() {
  const [k, to] = useState(0), found = [['nobody left', 'The museum is the saddest part. All those books, and nobody left who can read.', 'You said this in The Time Machine'], ['deliberately', 'I went to the woods because I wished to live deliberately', 'On a page of Walden'], ['shelley', 'Frankenstein', 'Mary Shelley']][k]!, [a, b] = found[1]!.toLowerCase().includes(found[0]!) ? found[1]!.split(new RegExp(`(?=${found[0]})`)) : [found[1]!, '']
  return <Scene foot={<Pick of={['Your words', 'The book’s', 'An author']} at={k} on={to} />}><div style="position:absolute;left:50%;top:22px;width:min(360px,calc(100% - 28px));transform:translateX(-50%);border-radius:14px;overflow:hidden;background:#200E2B;color:#fff"><div class="row" style="height:50px;padding:0 16px;gap:10px;border-bottom:1px solid rgba(255,255,255,.16);font-size:17px"><P d={I.search} size={20} />{found[0]}</div><div key={k} style="min-height:86px;padding:13px 16px;animation:pop .25s ease-out"><p style="font:600 16px/1.35 Gabarito,sans-serif">{a}{b && <><mark>{b.slice(0, found[0]!.length)}</mark>{b.slice(found[0]!.length)}</>}</p><p style="margin-top:4px;font-size:14px;color:#E6DDF0">{found[2]}</p></div></div></Scene>
}
function Dress() {
  const [k, to] = useState(0), [big, size] = useState(0), [name, bg, ink] = THEMES[k]!
  return <Scene foot={<>{(S.W < 380 ? [0, 4, 3] : [0, 2, 4, 3, 5]).map((i) => <button aria-label={`${THEMES[i]![0]} page`} aria-pressed={i === k} onClick={() => to(i)} style={`flex:none;width:44px;height:44px;border-radius:50%;background:${THEMES[i]![1]};border:4px solid ${i === k ? '#FF5470' : 'rgba(255,255,255,.35)'}`} />)}<button class="chip" onClick={() => size((big + 1) % 3)}>Bigger text</button></>}><div style={`position:absolute;left:50%;top:16px;bottom:0;width:min(300px,calc(100% - 28px));transform:translateX(-50%);padding:18px 20px 0;border-radius:10px 10px 0 0;background:${bg};color:${ink};overflow:hidden;transition:background .3s,color .3s`}><p style="font:700 15px/1.2 Gabarito,sans-serif">{name}</p><p style={`margin-top:8px;font:400 ${[17, 21, 26][big]}px/1.5 'Gentium Book Plus',serif`}>Simplicity, simplicity, simplicity! Let your affairs be as two or three, and not a hundred or a thousand.</p></div></Scene>
}
/** The building is yours, and a friend stands outside it. */
function Two() {
  const [n, to] = useState(3), t = T(), open = n >= 8, done = n >= 11, mint = TINTS[0]!.card, all = (from: number, till: number, not = -1) => Array.from({ length: till - from }, (_, i) => (from + i === not ? '' : pane(from + i, 5))).join('')
  const s: Shape = { n: 15, rows: 5, done: n, dark: all(n, 15), lit: all(0, n, 7), pink: '', fresh: '', part: '', all: '', theirs: open ? [[pane(7, 5), mint]] : [], mail: open ? [] : [[`${pane(7, 5)}m0 2l6 5 6-5`, mint]] }
  return <Scene foot={<button class="mid" onClick={() => to(done ? 3 : n + 1)}>{done ? 'Read it again' : 'Read on'}</button>}><div style={stand('calc(50% - 132px)', `width:78px;height:${tallOf(5)}px`)}><CharmArt size={34} style="position:absolute;left:22px;bottom:100%" /><House s={s} fill={t.b[1]!} z={1} /><Ledged g={{ id: 'maya', name: 'Maya', charm: 'cat', tint: mint, at: 11 / 15, now: true, text: '' }} size={32} x={78} up={floorAt(11 / 15, 5, 1)} /></div>
    <div role="status" style={`position:absolute;left:calc(50% + 4px);right:14px;top:50%;max-width:200px;transform:translateY(-50%);text-wrap:balance;font:700 16px/1.35 Gabarito,sans-serif;${open && !done ? `padding:12px 14px;border-radius:12px;background:${mint};color:#200E2B` : ''}`}>{done ? 'Now you’re on the same floor as Maya' : open ? '“Did you see that coming?”' : 'The envelope is a note from Maya'}</div></Scene>
}
/** The charms say what you did. Here they say what to do. */
const todo = (how: string) => how.replace(/^You (added|lit|spent|finished|read)/, (_, did: string) => ({ added: 'Add', lit: 'Light', spent: 'Spend', finished: 'Finish', read: 'Read' })[did]!)
function Friends() {
  const [k, to] = useState(0), CHARMS = charmList(), c = CHARMS[k]!
  return <Scene foot={<><button class="chip" onClick={() => to((k + CHARMS.length - 1) % CHARMS.length)}>Previous</button><span style="width:92px;text-align:center;font-weight:600;font-size:15px">{k + 1} of {CHARMS.length}</span><button class="chip" onClick={() => to((k + 1) % CHARMS.length)}>Next charm</button></>}><div style={stand('50%', 'margin-left:-118px')}><Tower rows={4} on={9} pink={4} color={T().b[3]!} z={1.05} /></div><div key={k} style={stand('50%', 'bottom:107px;margin-left:-108px;animation:pop .3s ease-out')}><CharmArt id={c.id} size={62} /></div><div role="status" style="position:absolute;left:calc(50% - 10px);top:50px;width:150px"><p style="font:700 22px/1.1 Gabarito,sans-serif">{c.name}</p><p style="margin-top:6px;line-height:1.35">{todo(c.how)}</p></div></Scene>
}
function Home() {
  const [on, to] = useState(true)
  return <Scene foot={<><span style="font-weight:600">Internet</span><button role="switch" aria-checked={on} aria-label="Internet" class={`tog${on ? ' on' : ''}`} onClick={() => to(!on)} style="margin:0 2px" /><span style="width:30px">{on ? 'On' : 'Off'}</span></>}><div style={stand('50%', 'margin-left:-118px')}><Tower rows={5} on={15} pink={7} color={T().b[2]!} z={0.9} /></div><div style={stand('50%', 'margin-left:-34px')}><Tower rows={3} on={6} color={T().b[0]!} z={0.9} /></div><div style={stand('50%', 'bottom:77px;margin-left:-22px')}><CharmArt id={charmOf().id} size={46} /></div><p role="status" style="position:absolute;left:calc(50% + 50px);top:46px;width:min(112px,calc(50% - 56px));font:700 18px/1.25 Gabarito,sans-serif">{on ? 'Your street is here.' : 'Still here. Nothing changes.'}</p></Scene>
}
const Keys = ({ of }: { of: string[] }) => <span style="display:inline-flex;gap:5px;flex-wrap:wrap">{of.map((k) => <kbd class="key">{k}</kbd>)}</span>

type Row = [name: string, text: ComponentChildren]
interface Floor { name: string; title: string; lead: string; Try?: () => any; rows: (Row | false)[] }
const floors = (): Floor[] => { const big = desk(), where = big ? 'above the page' : `in the controls. ${TAP} the middle of the page to open them`; return [
  { name: 'Add a book', title: 'Every book becomes a building', lead: 'The longer the book, the taller it stands.', Try: Grow, rows: [
    ['Your own books', `EPUBs, PDFs and comics without copy protection. Choose ${big ? 'Add a book' : 'the plus'} in the Library${TOUCH ? '' : ', or drop a file anywhere in the window'}.`],
    ['Free classics', 'Walden, The Time Machine, Frankenstein and Alice in Wonderland are ready to read.'],
    CAN_LINK && ['Copy or link', 'Keep a copy in Storeys, or link to your file so it takes no extra space.'],
    ['Your street', 'The five books you opened last stand in front. All books shows the rest.'],
    ['Change a name', `${big ? 'Click the pencil next to a book’s name'.replace('Click', TAP) : 'Hold a building'} to rename or remove it. Your notes can stay.`] ] },
  { name: 'Read', title: 'Reading lights the windows', lead: 'Yellow is read, dark is still to come, and pink holds a thought of yours.', Try: Light, rows: [
    ['Turn the page', TOUCH ? 'Tap the right or left edge, or swipe.' : 'Use the arrow keys, Space or the scroll wheel, or click the edge of the page.'],
    ['Move quickly', `Pull your ${charmOf().name.toLowerCase()} along the bar at the bottom. Jumping never loses your place, and never lights a window.`],
    ['Page numbers', `${TAP} the percentage in the corner to see page numbers instead.`],
    ['Contents and bookmarks', `Both are ${where}.`] ] },
  { name: 'Keep a moment', title: 'Say what a line made you think', lead: 'A moment is your thought, tied to the exact words.', Try: Say, rows: [
    ['Choose a line', `Hold a sentence${TOUCH ? '' : ', or right-click it'}. ${TAP} another one to stretch the choice.`],
    ['Speak or write', `Your voice is kept, and it’s turned into words on your ${DEVICE}.`],
    ['Come back to it', `${TAP} the pink button in the text to hear or read it beside its line.`],
    ['Do more with a line', 'Highlight it, copy it, look up a word, or share it as a picture of your street.'],
    ['Not sure what to say?', `Storeys asks you a question about your book, ${big ? 'in the Library' : 'in Moments'}, until you’ve kept a few.`] ] },
  ...(CAN ? [{ name: 'Read with friends', title: 'Read a book with someone', lead: 'A note waits, closed, until the other one gets to its page.', Try: Two, rows: [
    ['Invite a friend', `Open Friends${big ? ' at the top of the Library' : ''} and choose Invite. Pick a book from your Library and send one link, for one person. They don’t need an account.`],
    ['Open an invite', 'The link opens on the website. To use it in the app, copy it, open Friends, choose Invite, then I have an invite.'],
    ['Everyone at their window', 'The windows at the top are the people you read with. Choose one to see the books you two share. A lit window means they’re reading now.'],
    ['Share another book', 'Choose Share a book on their street, and they join with one tap.'],
    ['The building is yours', 'The windows are your own reading. A friend stands outside, at the floor they’ve reached.'],
    ['Start a book club', 'For up to eight people. Anyone can add the next book, and everyone joins the ones they like. If you’ve begun a book already, you can start afresh and get your place back afterwards.'],
    ['Let more people in', 'Choose a book you share with a friend, then Make it a book club. They’re asked first, and each of you decides whether your notes come along.'],
    ['One place at a time', 'A book is shared with one friend or in one club. If you choose it for somebody else, Storeys asks whether to move it or to make a club for all of you.'],
    ['Share it or keep it', 'You decide with every note, and you can change your mind later.'],
    ['Answer on the line', 'Reply with your voice or in writing, or with a word like “Love this”.'],
    ['See where they are', 'Their charm walks along your progress bar. You can hide yours.'],
    ['Something for you both', 'A question to answer, a place in the book to meet, and each other’s last words at the end.'],
    ['You decide how it goes on', 'Stop sharing is beside the book you’ve chosen. The two charms in the corner are for hiding your place, a pause, or ending it. Your books and progress always stay in your Library.'],
    ['Your other devices', 'Hold a building in the Library and choose Read on my other device. Your place, notes and bookmarks stay in step.'],
    ['Only for you', 'Shared notes are locked before they leave. Only the people you read with can open them. The book itself is never sent.'] ] as Row[] }] : []),
  { name: 'Comics and PDFs', title: 'Read a comic panel by panel', lead: 'Pictures stay whole, and you choose how close you get.', Try: Comic, rows: [
    ['Panel by panel', `Double-${tap} a panel to fill the screen with it, then ${TOUCH ? 'swipe' : 'press the right arrow'} for the next one.`],
    ['Speech bubbles', `${TAP} a bubble to enlarge it.`],
    ['Pin a thought', 'Hold anywhere on a picture, and your thought stays on that spot.'],
    ['Look closer', TOUCH ? 'Pinch, then drag to move around.' : 'Hold Ctrl and scroll, or pinch on a trackpad.'],
    ['PDFs', 'A PDF with text becomes a normal book, so you can change its type and search it. A scan is shown as pictures.'] ] },
  { name: 'Find anything', title: 'Find a book by something you said', lead: 'You don’t have to remember the title.', Try: Seek, rows: [
    ['Search everything', `Titles, authors, your own thoughts and every page of your books. ${big ? 'Search is' : 'The magnifying glass is'} at the top of the Library.`],
    ['Search this book', `While you read, it’s ${where}.`],
    ['Moments', 'Everything you said or wrote, newest first. See book takes you back to the line.'] ] },
  { name: 'Make it yours', title: 'Set the page the way you like', lead: 'Your choices are used for every book.', Try: Dress, rows: [
    ['Appearance', `It’s ${where}.`],
    ['Colour', 'Seven page colours, or one that follows the time of day.'],
    ['Type', 'Ten typefaces, two of them made for easier reading, with size, spacing and bold.'],
    ['Layout', 'Margins, alignment, and pages that slide, fold like paper or change at once.'],
    canFull && ['Full screen', TOUCH ? 'The buttons fade while you read. Tap the middle of the page to bring them back.' : 'The buttons fade until you move the mouse, so only the page is left.'] ] },
  { name: 'Look back', title: 'Watch your reading add up', lead: 'No adverts, and no warnings about missed days.', Try: Friends, rows: [
    ['Charms', `${CAN ? 'Sixteen' : 'Fifteen'} companions to unlock by reading. The first is a dog that looks like nobody else’s.`],
    ['Dress your charm', `${TAP} the one on your roof. Every part has its own colour, and your dog’s ears, tail and markings can change too.`],
    ['Journey', 'Your week as buildings. Each window is five minutes of reading.'],
    ['Old moments', 'Journey brings back something you said a while ago.'],
    ['The last page', 'When you finish a book, morning comes. Go through your moments, then leave one last thought.'] ] },
  { name: 'Keep it safe', title: 'Everything stays with you', lead: `Your books, notes and voice are kept ${KEPT}.`, Try: Home, rows: [
    ['Private', CAN ? 'There’s no account, and your books are never uploaded. Notes only leave when you share them.' : 'There’s no account, and nothing you add is uploaded.'],
    ['No internet needed', isPhone || KEPT.startsWith('on') ? 'Your books, notes and search all work offline.' : 'After your first visit, your street and books open offline too.'],
    ['Back up', 'At the bottom of Journey, Back up everything makes one file with your books, notes, recordings and progress.'],
    ['Move to another device', 'Open that file there with Restore a backup.'],
    CAN && TOUCH && !isPhone && ['On your Home Screen', 'Storeys fills the whole screen there and opens like an app. The steps are at the bottom of Friends.'],
    ['Take your notes along', 'Share notes as text gives you a copy you can read anywhere.'] ] },
  ...(TOUCH ? [] : [{ name: 'Shortcuts', title: 'Everything from the keyboard', lead: 'For when your hands are already there.', rows: [
    ['Turn the page', <Keys of={['←', '→', 'Space']} />], ['Search', <Keys of={['/', 'Ctrl F']} />], canFull && ['Full screen', <Keys of={['F']} />], ['Choose a book on the street', <Keys of={['←', '→']} />], ['Open it', <Keys of={['Enter']} />], ['Go back or close', <Keys of={['Esc']} />], ['Open this guide', <Keys of={['?']} />] ] as Row[] }]) ] }
export const floorCount = () => floors().length

/** The building with the floors in it. The ground floor is where you start. */
function Building({ all, at, w, room }: { all: Floor[]; at: number; w: number; room: number }) {
  const t = T(), h = Math.max(44, Math.min(64, Math.floor((room - 74) / all.length)))
  return <nav aria-label="Floors" style={`position:relative;width:${w}px`}><div aria-hidden="true" style={`height:12px;margin:0 -8px;background:color-mix(in srgb,${t.b[1]} 78%,#fff)`} />
    <ol style={`display:flex;flex-direction:column-reverse;margin:0;padding:0;list-style:none;background:${t.b[1]};color:#fff`}>{all.map((f, i) => { const on = i === at, seen = S.floors.includes(i); return <li><button aria-current={on ? 'step' : undefined} onClick={() => openGuide(i)} class="row floor" style={`width:100%;height:${h}px;padding:0 16px;gap:8px;text-align:left;border-top:2px solid rgba(0,0,0,.14);${on ? 'background:rgba(255,255,255,.2)' : ''}`}>{[0, 1].map(() => <i aria-hidden="true" style={`flex:none;width:18px;height:${Math.min(24, h - 22)}px;border-radius:2px;transition:background .5s;background:${seen ? '#FFE79A' : 'rgba(255,255,255,.2)'}`} />)}<span class="cut" style="padding-left:8px;font:600 17px/1.2 Gabarito,sans-serif">{f.name}</span>{seen && <span class="sr">, visited</span>}</button></li> })}</ol>
    <svg aria-hidden="true" width={w} height="30" style={`display:block;background:${t.b[1]}`}><path d={`M${w / 2 - 13} 30V15a13 13 0 0 1 26 0v15z`} fill="#fff" opacity=".3" /></svg>
    <CharmArt size={46} style={`position:absolute;right:14px;bottom:${at < 0 ? 0 : 30 + at * h - 1}px;transition:bottom .5s cubic-bezier(.3,1.4,.5,1)`} /></nav>
}
export function Guide() {
  const t = T(), all = floors(), at = S.guide!, big = desk() && S.W >= 860, f = all[Math.max(0, at)]!, top = Math.max(S.T, 14), last = at === all.length - 1, body = useRef<HTMLDivElement>(null), Try = f.Try
  useEffect(() => { bars(); body.current?.scrollTo(0, 0) }, [at])
  const story = <div ref={body} class="scroll grow" style={`padding:${big ? '34px' : '0'} ${big ? 'max(36px,calc((100% - 640px)/2))' : '0'} 28px`}><div key={at} style="animation:pale .3s ease-out">
    <div style={big ? '' : 'padding:6px 22px 0'}><h2 style={`font-size:${big ? 36 : 28}px;font-weight:800;line-height:1.08;text-wrap:balance`}>{f.title}</h2><p style="margin:10px 0 22px;font-size:18px;line-height:1.4;color:#E6DDF0">{f.lead}</p></div>
    {Try && <div style={big ? '' : 'padding:0 14px'}><Try /></div>}
    <dl style={`margin:${Try ? 26 : 0}px ${big ? 0 : 22}px 0;display:grid;grid-template-columns:${big ? '172px 1fr' : '1fr'};gap:${big ? '18px 24px' : '4px'}`}>{f.rows.filter((r): r is Row => !!r).map(([n, x]) => <><dt style="font:700 17px/1.35 Gabarito,sans-serif;color:#FFE79A">{n}</dt><dd style={`margin:0 0 ${big ? 0 : 16}px;font-size:17px;line-height:1.45`}>{x}</dd></>)}</dl></div></div>
  const foot = <div class="row" style={`flex:none;gap:10px;padding:12px ${big ? 'max(36px,calc((100% - 640px)/2))' : '22px'} ${12 + S.B}px;border-top:1px solid rgba(255,255,255,.14)`}><span class="cut grow" style="color:#E6DDF0">{big || S.W >= 420 ? 'Floor ' : ''}{at + 1} of {all.length}</span>{at > 0 && <button class="tool" style="height:50px" onClick={() => openGuide(at - 1)}>Back</button>}<button class="mid" onClick={() => (last ? closeGuide() : openGuide(at + 1))}>{last ? 'Start reading' : S.W < 380 ? 'Next floor' : `Next, ${all[at + 1]!.name}`}</button></div>
  if (big) { const w = Math.round(Math.max(330, Math.min(470, S.W * 0.34))); return <div class="fill" role="dialog" aria-label="How to use Storeys" style={`z-index:8;display:flex;background:${t.panel};color:#fff`}>
    <div class="sky" style={`position:relative;flex:none;width:${w}px;background:${t.sky};color:${t.ink}`}><div style={`padding-top:${top}px`}><Head title="How to use" size={32} back={closeGuide} /></div><div aria-hidden="true" style={`position:absolute;left:0;right:0;bottom:26px;height:130px;background:linear-gradient(to top,${t.low},transparent)`} /><div aria-hidden="true" style={`position:absolute;left:0;right:0;bottom:0;height:26px;background:color-mix(in srgb,${t.panel} 80%,#000)`} /><div style={`position:absolute;left:50%;transform:translateX(-50%);bottom:26px`}><Building all={all} at={at} w={Math.min(300, w - 60)} room={S.H - top - 116} /></div></div>
    <div class="grow" style={`display:flex;flex-direction:column;padding-top:${S.T}px`}>{story}{foot}</div></div> }
  // On a phone, first the whole building, then one floor at a time
  if (at < 0) return <div class="fill sky" role="dialog" aria-label="How to use Storeys" style={`z-index:8;background:${t.sky};color:${t.ink}`}><div style={`padding-top:${top}px`}><Head title="How to use" size={30} back={closeGuide} /><p style="padding:0 22px;font-size:17px;line-height:1.35">Go up floor by floor, or {tap} the one you need.</p></div><div aria-hidden="true" style={`position:absolute;left:0;right:0;bottom:${20 + S.B}px;height:150px;background:linear-gradient(to top,${t.low},transparent)`} /><div aria-hidden="true" style={`position:absolute;left:0;right:0;bottom:0;height:${20 + S.B}px;background:${t.panel}`} /><div style={`position:absolute;left:50%;transform:translateX(-50%);bottom:${20 + S.B}px`}><Building all={all} at={at} w={Math.min(340, S.W - 60)} room={S.H - top - S.B - 160} /></div></div>
  return <div class="fill" role="dialog" aria-label="How to use Storeys" style={`z-index:8;display:flex;flex-direction:column;background:${t.panel};color:#fff;padding-top:${top}px`}><Head title={f.name} size={20} back={() => openGuide(-1)} />{story}{foot}</div>
}
