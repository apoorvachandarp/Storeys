// Everything around the app that a computer or an Android phone has and an iPhone doesn't: keys, a back button, dropped files.
import { App as Phone } from '@capacitor/app'
import { S, addFile, back, canFull, closer, desk, fullScreen, hush, openBook, openGuide, openSearch, save, set, street, turn } from './app'
import { isAndroid, isDesk, isPhone, type Handle } from './store'
import { floorCount } from './ui/guide'

interface Desk { onOpen(f: (x: { name: string; data: Uint8Array<ArrayBuffer> }) => void): void }
declare global { interface Window { desk?: Desk; launchQueue?: { setConsumer(f: (x: { files: Handle[] }) => void): void } } }

export function around() {
  if (isAndroid) void Phone.addListener('backButton', () => { if (!back()) void save(true).then(() => Phone.minimizeApp()) })
  // A tablet can have a keyboard and a trackpad too
  addEventListener('keydown', keys); addEventListener('wheel', wheel, { passive: false })
  // Full screen: when the mouse rests, the buttons fade and only the street or the page is left. With a finger, turning pages keeps them away and a tap in the middle brings them back.
  let rest = 0, finger = false; const still = document.documentElement.classList, wake = () => { still.remove('still'); clearTimeout(rest); if (S.full) rest = window.setTimeout(() => { if (S.full && S.panel === 'quiet') still.add('still') }, 2600) }
  const moved = (e: Event) => { finger = (e as PointerEvent).pointerType === 'touch' && S.tab === 'reader' && !!(e.target as Element).closest?.('.page'); if (!finger) wake() }
  for (const what of ['pointermove', 'pointerdown', 'focusin']) addEventListener(what, moved, { passive: true })
  addEventListener('stir', (e) => { if (!S.full || still.contains('still') || !finger || (e as CustomEvent).detail !== 'tap') wake(); else if (S.panel === 'quiet') still.add('still') })
  if (isPhone) return
  // Dropping a book anywhere adds it
  let gone = 0; const lift = () => { clearTimeout(gone); if (S.dropping) set({ dropping: false }) }
  addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; clearTimeout(gone); gone = window.setTimeout(lift, 180); if (!S.dropping && e.dataTransfer?.types.includes('Files')) set({ dropping: true }) })
  addEventListener('drop', (e) => { e.preventDefault(); lift(); const f = e.dataTransfer?.files[0], h = (e.dataTransfer?.items[0] as any)?.getAsFileSystemHandle?.() as Promise<Handle | null> | undefined; if (f) void Promise.resolve(h).catch(() => null).then((x) => addFile(f, x)) })
  // Holding is for choosing words, so the browser's own menu would only get in the way
  addEventListener('contextmenu', (e) => { if (!(e.target as Element).closest?.('input,textarea')) e.preventDefault() })
  document.addEventListener('fullscreenchange', () => { set({ full: !!document.fullscreenElement }); wake() })
  window.desk?.onOpen((x) => void addFile(new File([x.data], x.name)))
  window.launchQueue?.setConsumer((x) => { const h = x.files[0]; void h?.getFile().then((f) => addFile(f, h)) })
  if (!isDesk) {
    // The browser's back button goes back inside the app first
    history.pushState('in', ''); addEventListener('popstate', () => { if (back()) history.pushState('in', ''); else history.back() })
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      // A new version is fetched while the old one is open. If the page was only just opened, it switches at once; otherwise it's there next time.
      const had = navigator.serviceWorker.controller, born = Date.now(); let busy = false; addEventListener('pointerdown', () => { busy = true }, { once: true, capture: true })
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !busy && Date.now() - born < 12000 && !S.busy) location.reload() })
      void navigator.serviceWorker.register('./sw.js').catch(console.warn)
    }
  }
}
const typing = (e: Event) => !!(e.target as Element).closest?.('input,textarea')
function keys(e: KeyboardEvent) {
  if (e.key === 'Escape') { if (back()) e.preventDefault(); return }
  if (typing(e) || S.busy || e.altKey) return
  if (S.guide !== null) { if (e.ctrlKey || e.metaKey || S.guide < 0) return; const up = ['ArrowRight', 'ArrowUp'].includes(e.key), down = ['ArrowLeft', 'ArrowDown'].includes(e.key); if (up || down) { e.preventDefault(); openGuide(Math.max(0, Math.min(floorCount() - 1, S.guide + (up ? 1 : -1)))) } return }
  if (e.key === '?' && !S.finding && !S.edit && !S.charms && (S.tab !== 'reader' || S.panel === 'quiet')) { e.preventDefault(); return openGuide() }
  const find = ((e.ctrlKey || e.metaKey) && ['f', 'k'].includes(e.key.toLowerCase())) || (e.key === '/' && !e.ctrlKey && !e.metaKey)
  if (find) { e.preventDefault(); if (S.tab === 'reader') { hush(); set({ panel: 'search', editing: true }) } else if (['library', 'moments', 'journey'].includes(S.tab) && !S.finding) openSearch(); return }
  if (e.ctrlKey || e.metaKey) return
  if (e.key.toLowerCase() === 'f' && canFull) { e.preventDefault(); return fullScreen() }
  const on = e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'), next = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key) && !(e.key === ' ' && e.shiftKey), prev = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)
  if (on && (e.key === ' ' || e.key === 'Enter')) return // the button's own
  if (S.tab === 'reader') {
    if (S.panel !== 'quiet' && S.panel !== 'controls' && !(desk() && ['search', 'look'].includes(S.panel))) return
    if (next || prev) { e.preventDefault(); if (S.panel === 'controls') hush(); void turn(next ? 1 : -1) }
    else if (e.key === 'Enter' && !desk()) { e.preventDefault(); if (S.panel === 'controls') hush(); else set({ panel: 'controls', win: null }) }
  } else if (S.tab === 'library' && !S.all && !S.finding && !S.charms && !S.edit) {
    const row = street(), i = row.findIndex((b) => b.id === S.sel)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); set({ sel: row[Math.max(0, Math.min(row.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]!.id }) } else if (e.key === 'Enter') { e.preventDefault(); openBook(S.sel) }
  }
}
let rolled = 0, sum = 0
/** The wheel turns one page at a time, however far it's rolled. */
function wheel(e: WheelEvent) {
  if (e.ctrlKey) { e.preventDefault(); if (S.tab === 'reader' && S.panel === 'quiet') closer(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 160), e.clientX, e.clientY); return } // also a pinch on a trackpad
  if (S.tab !== 'reader' || S.panel !== 'quiet' || S.guide !== null) return
  if (e.timeStamp - rolled > 260) sum = 0
  const was = sum; sum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; rolled = e.timeStamp
  if (Math.abs(was) < 40 && Math.abs(sum) >= 40) void turn(sum > 0 ? 1 : -1)
}
