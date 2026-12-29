// Turns speech into words with Whisper, on the device itself. It runs apart from the page, so reading stays smooth.
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
let ready: Promise<AutomaticSpeechRecognitionPipeline> | null = null
const load = (base: string) => {
  // Everything comes from the app's own files. Nothing is fetched from anywhere else.
  env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = new URL(base).pathname /* it looks for files only by path */; env.useBrowserCache = false; env.useWasmCache = false
  const w = env.backends.onnx.wasm!; w.wasmPaths = { mjs: base + 'engine.js', wasm: base + 'engine.wasm' }; w.proxy = false; w.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, navigator.hardwareConcurrency >> 1)) : 1
  return pipeline('automatic-speech-recognition', 'whisper-base', { dtype: 'q8', device: 'wasm' }) as Promise<AutomaticSpeechRecognitionPipeline>
}
addEventListener('message', async ({ data }: MessageEvent<{ base: string; sound: Float32Array; lang: string }>) => {
  try {
    const hear = await (ready ??= load(data.base)), long = data.sound.length > 16000 * 29
    const out = await hear(data.sound, { language: data.lang, task: 'transcribe', ...(long && { chunk_length_s: 30, stride_length_s: 5 }) })
    postMessage({ text: (Array.isArray(out) ? out.map((x) => x.text).join(' ') : out.text).trim() })
  } catch (e) { ready = null; postMessage({ error: String((e as Error)?.stack ?? e) }) }
})
