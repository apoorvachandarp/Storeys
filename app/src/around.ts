// Everything around the app that a computer or an Android phone has and an iPhone doesn't: keys, a back button, dropped files.
import { App as Phone } from '@capacitor/app'
import { S, addFile, back, closer, hush, openBook, save, set, street, turn } from './app'
import { isAndroid, isDesk, isPhone } from './store'

interface Desk { onOpen(f: (x: { name: string; data: Uint8Array<ArrayBuffer> }) => void): void }
declare global { interface Window { desk?: Desk; launchQueue?: { setConsumer(f: (x: { files: { getFile(): Promise<File> }[] }) => void): void } } }

export function around() {
  if (isAndroid) void Phone.addListener('backButton', () => { if (!back()) void save(true).then(() => Phone.minimizeApp()) })
  if (isPhone) return
  addEventListener('keydown', keys)
  // Dropping a book anywhere adds it
  addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy' })
  addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) void addFile(f) })
  addEventListener('wheel', wheel, { passive: false })
  // Holding is for choosing words, so the browser's own menu would only get in the way
  addEventListener('contextmenu', (e) => { if (!(e.target as Element).closest?.('input,textarea')) e.preventDefault() })
  window.desk?.onOpen((x) => void addFile(new File([x.data], x.name)))
  window.launchQueue?.setConsumer((x) => { void x.files[0]?.getFile().then(addFile) })
  if (!isDesk) {
    // The browser's back button goes back inside the app first
    history.pushState('in', ''); addEventListener('popstate', () => { if (back()) history.pushState('in', ''); else history.back() })
    if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(console.warn)
  }
}
const typing = (e: Event) => !!(e.target as Element).closest?.('input,textarea')
function keys(e: KeyboardEvent) {
  if (e.key === 'Escape') { if (back()) e.preventDefault(); return }
  if (typing(e) || S.busy || e.altKey) return
  const find = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f'
  if (find) { e.preventDefault(); if (S.tab === 'reader') { hush(); set({ panel: 'search', editing: true }) } else if (S.tab === 'library') set({ finding: true, find: '' }); return }
  if (e.ctrlKey || e.metaKey) return
  const on = e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'), next = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key) && !(e.key === ' ' && e.shiftKey), prev = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)
  if (on && (e.key === ' ' || e.key === 'Enter')) return // the button's own
  if (S.tab === 'reader') {
    if (S.panel !== 'quiet' && S.panel !== 'controls') return
    if (next || prev) { e.preventDefault(); if (S.panel === 'controls') hush(); void turn(next ? 1 : -1) }
    else if (e.key === 'Enter') { e.preventDefault(); if (S.panel === 'controls') hush(); else set({ panel: 'controls', win: null }) }
  } else if (S.tab === 'library' && !S.all && !S.finding && !S.charms && !S.edit) {
    const row = street(), i = row.findIndex((b) => b.id === S.sel)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); set({ sel: row[Math.max(0, Math.min(row.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]!.id }) } else if (e.key === 'Enter') { e.preventDefault(); openBook(S.sel) }
  }
}
let rolled = 0, sum = 0
/** The wheel turns one page at a time, however far it's rolled. */
function wheel(e: WheelEvent) {
  if (e.ctrlKey) { e.preventDefault(); if (S.tab === 'reader' && S.panel === 'quiet') closer(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 160), e.clientX, e.clientY); return } // also a pinch on a trackpad
  if (S.tab !== 'reader' || S.panel !== 'quiet') return
  if (e.timeStamp - rolled > 260) sum = 0
  const was = sum; sum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; rolled = e.timeStamp
  if (Math.abs(was) < 40 && Math.abs(sum) >= 40) void turn(sum > 0 ? 1 : -1)
}
