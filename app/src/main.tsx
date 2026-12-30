import { render } from 'preact'
import '@fontsource/gabarito/latin-500.css'
import '@fontsource/gabarito/latin-600.css'
import '@fontsource/gabarito/latin-700.css'
import '@fontsource/gabarito/latin-800.css'
import '@fontsource/gentium-book-plus/latin-400.css'
import './style.css'
import { S, bars, onChange, start, tint } from './app'
import { All, Built, Choose, Edit, Finish, Home, Journey, Lost, Moments, Replay, Welcome, Words } from './ui/street'
import { Charms, Wardrobe } from './ui/charms'
import { Guide } from './ui/guide'
import { Search } from './ui/search'
import { Page } from './ui/reader'
import { Overlay, Together } from './ui/together'
import { APPLE, HOMESCREEN, blursTop } from './store'
import { look } from './together'

function App() {
  if (!S.ready) return null
  const V = { library: S.all ? All : Home, moments: Moments, journey: Journey, together: Together, reader: Page, welcome: Welcome, choose: Choose, built: Built, finish: Finish, replay: Replay, words: Words }[S.tab]
  return <><V key={S.tab === 'reader' ? `reader${S.visit}` : S.tab} />{S.finding && <Search />}{S.charms && <Charms />}{S.dress && <Wardrobe />}{S.edit && <Edit />}<Overlay />{S.lost && <Lost />}{S.guide !== null && <Guide />}{S.dropping && <div class="fill" style="z-index:8;pointer-events:none;display:flex;align-items:center;justify-content:center;background:rgba(14,6,20,.62);font:800 34px/1.2 Gabarito,sans-serif"><div style="padding:44px 56px;border:4px dashed #FFE79A;border-radius:20px">Drop it here to add it to your street</div></div>}{APPLE && HOMESCREEN && !blursTop() && S.T > 0 && <div aria-hidden="true" class="shade" style={`height:${S.T + 8}px`} />}{S.busy && <div class="toast" role="status">{S.busy}</div>}{S.toast && !S.busy && <div class="toast" role="status">{S.toast}</div>}</>
}
const root = document.getElementById('app')!
let queued = false
onChange(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(<App />, root); look(); tint() }) })
void start().then(bars)
if (import.meta.env.MODE === 'selftest') void import('./selftest').then((t) => t.selftest())
