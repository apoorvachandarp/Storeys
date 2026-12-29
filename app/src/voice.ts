// Recording and turning speech into words. The phone does both itself; nothing is sent anywhere.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { isPhone, store } from './store'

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
/** Opens the phone's own dictionary. */
export const define = async (word: string) => { if (isPhone) await native.define({ word }) }
export const stayAwake = async (on: boolean) => { if (isPhone) await native.awake({ on }) }
export const audioName = (id: string) => `audio/${id}.m4a`

type On = { level(l: number, s: number): void; interrupted(x: { id: string; seconds: number }): void }
let on: On = { level() {}, interrupted() {} }
let web: { id: string; rec: MediaRecorder; ctx: AudioContext; parts: Blob[]; t0: number; timer: number } | null = null

export const voice = {
  async listen(f: On) {
    on = f
    if (!isPhone) return
    await native.addListener('level', (x) => on.level(x.level, x.seconds))
    await native.addListener('interrupted', (x) => on.interrupted(x))
  },
  async start(id: string) {
    if (isPhone) return native.start({ id })
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), ctx = new AudioContext(), an = ctx.createAnalyser()
    ctx.createMediaStreamSource(stream).connect(an)
    const rec = new MediaRecorder(stream), parts: Blob[] = [], buf = new Float32Array(an.fftSize), t0 = Date.now()
    rec.ondataavailable = (e) => parts.push(e.data); rec.start(1000)
    web = { id, rec, ctx, parts, t0, timer: window.setInterval(() => { an.getFloatTimeDomainData(buf); on.level(Math.min(1, Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length) * 5), (Date.now() - t0) / 1000) }, 80) }
  },
  async stop(): Promise<{ id: string; seconds: number }> {
    if (isPhone) return native.stop()
    const w = web!; web = null; clearInterval(w.timer)
    await new Promise((ok) => { w.rec.onstop = ok; w.rec.stop() })
    w.rec.stream.getTracks().forEach((t) => t.stop()); void w.ctx.close()
    await store.putFile(audioName(w.id), new Blob(w.parts, { type: w.rec.mimeType }))
    return { id: w.id, seconds: (Date.now() - w.t0) / 1000 }
  },
  async cancel() {
    if (isPhone) return native.cancel()
    if (web) { clearInterval(web.timer); web.rec.stop(); web.rec.stream.getTracks().forEach((t) => t.stop()); void web.ctx.close(); web = null }
  },
  async transcribe(id: string, hints: string[]) {
    if (!isPhone) throw new Error('Words from speech need the phone app')
    return (await native.transcribe({ id, hints })).text
  },
  recover: async () => (isPhone ? (await native.recover()).found : []),
}
