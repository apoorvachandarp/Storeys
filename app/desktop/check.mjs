// Opens the finished desktop app the way a reader would, and checks the main things: a book opens, pages turn,
// speech becomes words, nothing gets out, and everything is still there after a restart.
// node desktop/check.mjs <the app> <a book> [a sound file to speak, and a word that must be in it]
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const [exe, book, sound, word] = process.argv.slice(2), data = mkdtempSync(join(tmpdir(), 'storeys-')), port = 9333, first = exe.includes('node_modules') ? [resolve('desktop')] : []
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)); let bad = 0, app
const ok = (what, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', what, v ? '' : x) }
const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await nap(150) } return null }
async function open(...files) {
  app = spawn(exe, [`--remote-debugging-port=${port}`, ...(sound ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve(sound)}`, '--disable-features=AudioServiceSandbox,AudioServiceOutOfProcess'] : []), ...first, ...files.map((f) => resolve(f))], { env: { ...process.env, STOREYS_DATA: data }, stdio: 'ignore' })
  const page = await until(async () => { try { return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.url.startsWith('app:')) } catch { return null } }, 40000)
  if (!page) throw new Error('The app did not open')
  const c = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let n = 0; await new Promise((o) => (c.onopen = o)); c.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id) }
  const send = (method, params = {}) => new Promise((o) => { wait.set(++n, o); c.send(JSON.stringify({ id: n, method, params })) })
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value
  return { send, ev, text: () => ev('document.body.innerText'), click: (t) => ev(`(()=>{const b=[...document.querySelectorAll('button')].filter(b=>(b.getAttribute('aria-label')||b.innerText).trim().startsWith(${JSON.stringify(t)})).pop();b?.click();return !!b})()`),
    key: async (k, v) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: v }) },
    hold: async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await nap(650); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }) },
    picture: async (f) => writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')) }
}
const close = async (p) => { await nap(800); void p.send('Browser.close'); await Promise.race([new Promise((o) => app.once('exit', o)), nap(6000)]); app.kill(); await nap(800) }
try {
  let p = await open(book)
  ok('a book opened with the app is added', await until(async () => /on your street/i.test(await p.text())), await p.text())
  ok('the page can’t reach the internet or the computer', await p.ev(`typeof require==='undefined'&&typeof process==='undefined'&&Promise.all([fetch('https://example.com').then(()=>false,()=>true),fetch('/..%2fmain.cjs').then(r=>r.status===403)]).then(x=>x.every(Boolean))`))
  await nap(1200); await p.click('Start reading'); await nap(2000); await p.key('ArrowRight', 39); await nap(1000); await p.picture('desktop/out/reading.png')
  await p.hold(400, 260); ok('holding picks a sentence', await until(async () => /Speak/.test(await p.text()), 4000), await p.text())
  if (sound) { await p.click('Speak'); await nap(6500); await p.click('Keep this moment'); const t = Date.now(); ok('speech becomes words', await until(async () => new RegExp(word, 'i').test(await p.text()), 90000), await p.text()); console.log(`     in ${((Date.now() - t) / 1000).toFixed(1)} s`) }
  await p.key('Escape', 27); await nap(500); await p.key('Escape', 27); await nap(1000); await p.picture('desktop/out/street.png'); await close(p)
  p = await open(); ok('everything is there after a restart', await until(async () => /Keep reading/.test(await p.text()), 8000), await p.text())
  if (sound) { await p.click('Moments'); ok('the note too', await until(async () => new RegExp(word, 'i').test(await p.text()), 4000), await p.text()) }
  await close(p)
} catch (e) { bad++; console.error(e); app?.kill() }
await nap(500); try { rmSync(data, { recursive: true, force: true }) } catch {}
console.log(bad ? `${bad} failed` : 'All good'); process.exit(bad ? 1 : 0)
