import { render } from 'preact'
import '@fontsource/gabarito/latin-500.css'
import '@fontsource/gabarito/latin-600.css'
import '@fontsource/gabarito/latin-700.css'
import '@fontsource/gabarito/latin-800.css'
import '@fontsource/gentium-book-plus/latin-400.css'
import './style.css'
import { S, bars, onChange, start } from './app'
import { All, Built, Charms, Choose, Edit, Finish, Home, Journey, Moments, Replay, Search, Welcome, Words } from './ui/street'
import { Page } from './ui/reader'

function App() {
  if (!S.ready) return null
  const V = { library: S.all ? All : Home, moments: Moments, journey: Journey, reader: Page, welcome: Welcome, choose: Choose, built: Built, finish: Finish, replay: Replay, words: Words }[S.tab]
  return <><V key={S.tab === 'reader' ? `reader${S.visit}` : S.tab} />{S.finding && <Search />}{S.charms && <Charms />}{S.edit && <Edit />}{S.busy && <div class="toast" role="status">{S.busy}</div>}{S.toast && !S.busy && <div class="toast" role="status">{S.toast}</div>}</>
}
const root = document.getElementById('app')!
let queued = false
onChange(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(<App />, root) }) })
void start().then(bars)
if (import.meta.env.MODE === 'selftest') void import('./selftest').then((t) => t.selftest())
