// Recording and turning speech into words. The device does both itself; no recording is ever sent anywhere.
// The iPhone app has its own recorder and Apple's speech to text. Everywhere else the browser records and Whisper listens.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { soundType } from './core'
import { TOUCH, isAndroid, isDesk, isIOS, isPhone, shell, store } from './store'

interface VoicePlugin {
  start(o: { id: string }): Promise<void>
  stop(): Promise<{ id: string; seconds: number }>
  cancel(): Promise<void>
  transcribe(o: { id: string; hints: string[] }): Promise<{ text: string }>
  define(o: { word: string }): Promise<void>
  awake(o: { on: boolean }): Promise<void>
  recover(): Promise<{ found: { id: string; seconds: number }[] }>
  addListener(e: 'level', f: (x: { level: number; seconds: number }) => void): Promise<PluginListenerHandle>
  addListener(e: 'interrupted', f: (x: { id: string; seconds: number }) => void): Promise<PluginListenerHandle>
}
const native = registerPlugin<VoicePlugin>('Voice')
/** Opens the iPhone's own dictionary. */
export const define = (word: string) => native.define({ word })
let lock: WakeLockSentinel | null = null
export async function stayAwake(on: boolean) {
  if (isIOS) return native.awake({ on })
  if (isAndroid) return shell.awake({ on })
  if (!on) { const l = lock; lock = null; return l?.release() }
  if ((!lock || lock.released) && !document.hidden) lock = (await navigator.wakeLock?.request('screen')) ?? null
}
export const audioName = (id: string) => `audio/${id}.m4a`
/** A recording to play or to send, with its real kind instead of the one its name suggests. */
export async function recording(id: string) { const f = await store.getFile(audioName(id)); return new Blob([f], { type: soundType(new Uint8Array(await f.slice(0, 12).arrayBuffer())) }) }

type On = { level(l: number, s: number): void; interrupted(x: { id: string; seconds: number }): void }
let on: On = { level() {}, interrupted() {} }
interface Take { id: string; rec: MediaRecorder; ctx: AudioContext; parts: Blob[]; t0: number; timer: number; saved: number; saving: Promise<unknown> }
let web: Take | null = null
/** The recording in progress, noted down so it can be found again if the app closes. */
const NOTE = 'storeys-recording'
const secs = (w: Take) => (Date.now() - w.t0) / 1000, whole = (w: Take) => new Blob(w.parts, { type: w.rec.mimeType })
const keepSoFar = (w: Take) => (w.saving = w.saving.then(async () => { if (web !== w || !w.parts.length) return; w.saved = Date.now(); const s = secs(w); await store.putFile(audioName(w.id), whole(w)); if (web === w) localStorage.setItem(NOTE, JSON.stringify({ id: w.id, seconds: s })) }).catch(console.warn))
function finish(w: Take) { clearInterval(w.timer); w.rec.stream.getTracks().forEach((t) => t.stop()); void w.ctx.close() }
async function stopWeb(): Promise<{ id: string; seconds: number }> {
  const w = web!, seconds = secs(w); web = null
  if (w.rec.state !== 'inactive') await new Promise((ok) => { w.rec.onstop = ok; w.rec.stop() })
  finish(w); await w.saving; await store.putFile(audioName(w.id), whole(w)); localStorage.removeItem(NOTE)
  return { id: w.id, seconds }
}
/** The app was put away, or the microphone was taken by a call: keep what was said so far. */
const cutShort = () => { if (web) void stopWeb().then((x) => on.interrupted(x), console.error) }

let worker: Worker | null = null, resting = 0, queue: Promise<unknown> = Promise.resolve()
const speechFiles = () => new URL('speech/', document.baseURI).href
async function listen(id: string): Promise<string> {
  const ctx = new OfflineAudioContext(1, 1, 16000), b = await ctx.decodeAudioData(await (await store.getFile(audioName(id))).arrayBuffer())
  const sound = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) sound[i]! += d[i]! / b.numberOfChannels }
  // Silence makes Whisper imagine words
  if (sound.length < 3200 || Math.max(...Array.from({ length: Math.ceil(sound.length / 1600) }, (_, i) => { let s = 0; const e = Math.min(sound.length, (i + 1) * 1600); for (let k = i * 1600; k < e; k++) s += sound[k]! ** 2; return Math.sqrt(s / 1600) })) < 0.004) return ''
  clearTimeout(resting); worker ??= new Worker(new URL('./speech.ts', import.meta.url), { type: 'module' })
  const w = worker
  try {
    return await new Promise<string>((ok, no) => {
      w.onmessage = ({ data }) => (data.error ? no(new Error(data.error)) : ok(data.text)); w.onerror = (e) => no(new Error(e.message || 'speech'))
      w.postMessage({ base: speechFiles(), sound, lang: (navigator.language || 'en').split('-')[0]!.toLowerCase() }, [sound.buffer])
    })
  } catch (e) { w.terminate(); if (worker === w) worker = null; throw e } finally { resting = window.setTimeout(() => { worker?.terminate(); worker = null }, 90000) } // it holds a lot of memory
}
/** On the web the speech files are fetched the first time they are needed. True if that is still to come. */
export const speechToFetch = async () => { if (isPhone || isDesk) return false; try { return !(await caches.match(speechFiles() + 'whisper-base/onnx/decoder_model_merged_quantized.onnx')) } catch { return false } }

export const voice = {
  async listen(f: On) {
    on = f
    if (isIOS) { await native.addListener('level', (x) => on.level(x.level, x.seconds)); await native.addListener('interrupted', (x) => on.interrupted(x)); return }
    // A phone silences the microphone when the app is put away. A computer goes on listening in another window.
    if (TOUCH) document.addEventListener('visibilitychange', () => { if (document.hidden) cutShort() })
    addEventListener('pagehide', () => { if (web) { web.rec.requestData(); void keepSoFar(web) } })
  },
  async start(id: string) {
    if (isIOS) return native.start({ id })
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), ctx = new AudioContext(), an = ctx.createAnalyser()
    ctx.createMediaStreamSource(stream).connect(an)
    // The same kind of file as the iPhone makes, where the browser can, so a backup plays anywhere
    const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)), rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 64000 }), buf = new Float32Array(an.fftSize)
    const w: Take = (web = { id, rec, ctx, parts: [], t0: Date.now(), saved: Date.now(), saving: Promise.resolve(), timer: window.setInterval(() => { an.getFloatTimeDomainData(buf); const db = 20 * Math.log10(Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length) || 1e-6); on.level(Math.max(0, Math.min(1, (db + 50) / 45)), secs(w)) }, 70) })
    rec.ondataavailable = (e) => { if (!e.data.size) return; w.parts.push(e.data); if (web === w && Date.now() - w.saved > 4000) void keepSoFar(w) }
    stream.getAudioTracks()[0]!.onended = () => { if (web === w) cutShort() }
    rec.start(1000)
  },
  stop: async (): Promise<{ id: string; seconds: number }> => (isIOS ? native.stop() : stopWeb()),
  async cancel() {
    if (isIOS) return native.cancel()
    const w = web; if (!w) return; web = null
    if (w.rec.state !== 'inactive') w.rec.stop(); finish(w); await w.saving; localStorage.removeItem(NOTE); await store.delFile(audioName(w.id))
  },
  async transcribe(id: string, hints: string[]) {
    if (isIOS) return (await native.transcribe({ id, hints })).text
    const mine = queue.then(() => listen(id)); queue = mine.catch(() => {}); return mine
  },
  async recover(): Promise<{ id: string; seconds: number }[]> {
    if (isIOS) return (await native.recover()).found
    const left = localStorage.getItem(NOTE); if (!left) return []
    localStorage.removeItem(NOTE); return [JSON.parse(left)]
  },
}
