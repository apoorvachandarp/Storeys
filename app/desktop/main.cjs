// The Windows app: one window around the same pages as the iPhone, Android and web versions.
const { app, BrowserWindow, protocol, session, shell } = require('electron')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const { readFile } = require('node:fs/promises')
const { basename, join, normalize, sep } = require('node:path')

const ROOT = join(__dirname, 'app'), HOME = 'app://storeys/index.html'
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', wasm: 'application/wasm', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff', epub: 'application/epub+zip' }
// Its own address, so books and notes are kept like on a website, and so nothing on the computer can be read through it
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }])
const RELAY = (() => { try { const { url } = JSON.parse(readFileSync(join(ROOT, 'relay.json'), 'utf8')); return url ? [`${url}/r/`, `${url.replace(/^http/, 'ws')}/r/`] : [] } catch { return [] } })()
if (process.env.STOREYS_DATA) app.setPath('userData', process.env.STOREYS_DATA) // for tests

let win = null, waiting = [], listening = false
const book = (a) => /\.(epub|pdf)$/i.test(a) && !a.startsWith('-') && existsSync(a)
async function hand(path) {
  if (!win || !listening) { waiting.push(path); return }
  try { win.webContents.send('open', { name: basename(path), data: new Uint8Array(await readFile(path)) }) } catch (e) { console.error(e) }
}
const place = () => join(app.getPath('userData'), 'window.json')
function open() {
  let at = { width: 1180, height: 800 }; try { at = { ...at, ...JSON.parse(readFileSync(place(), 'utf8')) } } catch {}
  win = new BrowserWindow({ ...at, minWidth: 380, minHeight: 560, title: 'Storeys', backgroundColor: '#200E2B', autoHideMenuBar: true, show: false, icon: join(__dirname, 'icon.png'), webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } })
  if (process.platform !== 'darwin') win.removeMenu()
  if (at.full) win.maximize()
  win.once('ready-to-show', () => win.show())
  win.on('close', () => { try { writeFileSync(place(), JSON.stringify({ ...win.getNormalBounds(), full: win.isMaximized() })) } catch {} })
  win.on('closed', () => { win = null; listening = false })
  // Books can't take the window elsewhere. Ordinary links open in the browser.
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault() } })
  win.webContents.ipc.on('listening', () => { listening = true; for (const p of waiting.splice(0)) void hand(p) })
  void win.loadURL(HOME)
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } else open(); argv.slice(1).filter(book).forEach(hand) })
  app.on('open-file', (e, path) => { e.preventDefault(); void hand(path) })
  waiting = process.argv.slice(1).filter(book)
  void app.whenReady().then(() => {
    protocol.handle('app', async (q) => {
      const u = new URL(q.url), file = normalize(join(ROOT, decodeURIComponent(u.pathname)))
      if (u.host !== 'storeys' || !file.startsWith(ROOT + sep)) return new Response(null, { status: 403 })
      try { return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[file.split('.').pop()] ?? 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' } }) } catch { return new Response(null, { status: 404 }) }
    })
    // The microphone, keeping the screen on, copying and full screen. Nothing else, and only for the app's own page.
    const may = new Set(['media', 'screen-wake-lock', 'clipboard-sanitized-write', 'fullscreen', 'persistent-storage']), mine = (from) => String(from ?? '').startsWith('app://storeys')
    session.defaultSession.setPermissionRequestHandler((w, what, done, d) => done(may.has(what) && mine(d.requestingUrl) && !(d.mediaTypes ?? []).includes('video')))
    session.defaultSession.setPermissionCheckHandler((w, what, from) => may.has(what) && mine(from))
    // Only the relay for reading together gets through, and nothing else, whatever a book contains
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(app|blob|data|devtools):/.test(d.url) && !RELAY.some((r) => d.url.startsWith(r)) }))
    open()
    app.on('activate', () => { if (!win) open() })
  })
  app.on('window-all-closed', () => app.quit())
}
