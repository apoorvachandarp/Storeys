// Runs the checks that only mean something on a real phone's engine. Built with: npm run selftest
import * as A from './app'
import { BookError } from './engine'
import { store } from './store'
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
export async function selftest() {
  const out: Record<string, unknown> = {}
  const { S } = A, until = async (f: () => unknown, ms = 15000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timed out: ' + f); await wait(30) } }
  try {
    await until(() => S.ready); const T0 = performance.now(); out.startMs = Math.round(T0)
    const file = await (await fetch('./classics/walden.epub')).blob()
    let t = performance.now(); const b = (await A.addBook(file, { title: 'Walden (test)', author: 'x' }))!; out.addMs = Math.round(performance.now() - t); out.words = b.words
    t = performance.now(); A.openBook(b.id); await until(() => S.page); out.openMs = Math.round(performance.now() - t)
    const R = A.reader()!; out.transitions = 'startViewTransition' in document
    const bad: string[] = [], ms: any[] = []
    for (let k = 0; k < 10; k++) { await R.goTo(Math.floor((b.chars * (k + 0.5)) / 10)); const s = R.firstSentence(), p = R.passage(s)!; ms.push({ id: 't' + k, book: b.id, ...p, kind: 'voice', text: '', state: 'done', at: Date.now(), relived: 0, abs: s[0] }) }
    R.setMoments(ms)
    for (const x of [{ size: 16, font: 'gabarito', align: 'start' as const, lead: 1 }, { size: 32, font: 'garamond', align: 'justify' as const, lead: 3 }]) { A.setLook(x); await wait(500); for (const m of ms) { await R.goTo(m.abs); await wait(60); if (R.passage([m.abs, m.abs + m.end - m.start])?.quote !== m.quote || S.page!.start > m.abs || S.page!.end < m.abs) bad.push(m.id) } }
    out.moments = `${20 - bad.length} of 20`; A.setLook({ size: 21, font: 'gentium', lead: 2 }); R.setMoments([]); await wait(300)
    out.safe = [S.T, S.B, S.W, S.H]
    t = performance.now(); const blob = await store.getFile(`books/${b.id}.epub`); out.readFileMs = Math.round(performance.now() - t); const { measure } = await import('./engine'); t = performance.now(); await measure(blob); out.measureMs = Math.round(performance.now() - t); t = performance.now(); await store.putFile('t.bin', blob); out.writeMs = Math.round(performance.now() - t); await store.delFile('t.bin')
    t = performance.now(); A.leave(); await wait(50); A.openBook(b.id); await until(() => S.page); out.reopenMs = Math.round(performance.now() - t); const R2 = A.reader()!
    await R2.goTo(Math.floor(b.chars * 0.3)); const ts: number[] = []; let gaps = 0
    for (let i = 0; i < 40; i++) { const e = S.page!.end; t = performance.now(); await R2.turn(1); ts.push(performance.now() - t); if (Math.abs(S.page!.start - e) > 3) gaps++; await until(() => !R2.busy) }
    ts.sort((x, y) => x - y); out.turnMs = [Math.round(ts[20]!), Math.round(ts[39]!)]; out.gaps = gaps
    let frames = 0, last = performance.now(), worst = 0, go = true; const tick = (n: number) => { frames++; worst = Math.max(worst, n - last); last = n; if (go) requestAnimationFrame(tick) }; requestAnimationFrame(tick)
    t = performance.now(); for (let i = 0; i < 6; i++) { await A.turn(1); await wait(60) } go = false; out.shutter = { fps: Math.round((frames * 1000) / (performance.now() - t)), worstFrameMs: Math.round(worst) }
    A.leave(); await wait(200); await store.delFile(`books/${b.id}.epub`); S.books = S.books.filter((x) => x.id !== b.id); S.sessions = []
    const evil = await fetch('./evil.epub').catch(() => null)
    if (evil?.ok) { const e = await A.addBook(await evil.blob()); if (e) { A.openBook(e.id); await until(() => S.page); await wait(800); out.scriptsRan = (window as any).EVIL ?? 'none'; A.leave(); await store.delFile(`books/${e.id}.epub`); S.books = S.books.filter((x) => x.id !== e.id) } }
    const clip = await fetch('./clip.m4a').catch(() => null)
    if (clip) { const { voice, audioName } = await import('./voice'), id = crypto.randomUUID(); await store.putFile(audioName(id), await clip.blob()); for (const k of ['first', 'second']) { t = performance.now(); try { out['words_' + k] = [await voice.transcribe(id, ['Queequeg', 'Thoreau']), Math.round(performance.now() - t)] } catch (e) { out['words_' + k] = String(e) } } const m = { ...ms[0], id, seconds: 8 }; S.moments = [...S.moments, m]; await A.play(id); await wait(1500); out.playback = [S.playing, Math.round(S.prog * 100) / 100]; A.stopSound(); S.moments = S.moments.filter((x) => x.id !== id); await store.delFile(audioName(id)) }
    out.voice = S.moments.map((m) => [m.kind, m.state, m.seconds, m.text])
    try { await A.addBook(new Blob(['not a book'])) } catch (e) { out.badFile = e instanceof BookError }
    out.badFileSays = S.toast
    await A.save(true)
  } catch (e) { out.error = String(e) + ' ' + (e as Error).stack }
  await store.putFile('selftest.json', new Blob([JSON.stringify(out)]))
  const d = document.createElement('pre'); d.style.cssText = 'position:fixed;inset:60px 10px auto;z-index:99;background:#000;color:#0f0;font:11px monospace;white-space:pre-wrap;padding:8px'; d.textContent = JSON.stringify(out, null, 1); document.body.append(d)
}
