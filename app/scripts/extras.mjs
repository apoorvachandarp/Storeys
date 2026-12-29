// Speech to text and the dictionary for Android, Windows and the web. The iPhone has its own, so its app stays small.
// `node scripts/extras.mjs` gets them ready in extras/. `node scripts/extras.mjs dist` then copies them into a build.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// ---- speech: OpenAI's Whisper "base", which knows about a hundred languages, and the small engine that runs it
const REV = '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c', MODEL = { // file: its fingerprint
  'config.json': 'f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b',
  'generation_config.json': '61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0',
  'preprocessor_config.json': 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'tokenizer_config.json': '2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573',
  'tokenizer.json': '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
  'onnx/decoder_model_merged_quantized.onnx': 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b',
  'onnx/encoder_model_quantized.onnx': '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46',
}
const sha = (b) => createHash('sha256').update(b).digest('hex')
for (const [f, want] of Object.entries(MODEL)) {
  const to = `extras/speech/whisper-base/${f}`; if (existsSync(to) && sha(readFileSync(to)) === want) continue
  console.log('Downloading', f); const r = await fetch(`https://huggingface.co/onnx-community/whisper-base/resolve/${REV}/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`)
  const b = Buffer.from(await r.arrayBuffer()); if (sha(b) !== want) throw new Error(`${f} is not the file that was expected (${sha(b)})`)
  mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, b)
}
for (const [a, b] of [['ort-wasm-simd-threaded.mjs', 'engine.js'], ['ort-wasm-simd-threaded.wasm', 'engine.wasm']]) cpSync(`node_modules/onnxruntime-web/dist/${a}`, `extras/speech/${b}`)

// ---- dictionary: Princeton's WordNet, cut into small files by the first two letters
const DICT = 5
if (!existsSync('extras/dict/v') || readFileSync('extras/dict/v', 'utf8') !== String(DICT)) {
  rmSync('extras/dict', { recursive: true, force: true }); mkdirSync('extras/dict', { recursive: true })
  const from = 'node_modules/wordnet-db/dict', parts = new Map()
  for (const [pos, name] of [['noun', 'noun'], ['verb', 'verb'], ['adj', 'adjective'], ['adv', 'adverb']]) {
    const data = readFileSync(`${from}/data.${pos}`) // offsets are in bytes
    for (const line of readFileSync(`${from}/index.${pos}`, 'latin1').split('\n')) {
      if (!line || line.startsWith(' ')) continue
      const p = line.trim().split(/\s+/), word = p[0]; if (/[_\d]/.test(word)) continue
      const n = +p[2], lines = p.slice(-n).map((o) => data.toString('latin1', +o, data.indexOf(10, +o)))
      // "it" is not information technology, and "he" is not helium
      const real = lines.filter((text) => { const f = text.split(' '), k = parseInt(f[3], 16), as = Array.from({ length: k }, (_, i) => f[4 + i * 2].replace(/\(.*/, '')).find((x) => x.toLowerCase() === word) ?? word; return !(as.length < 4 && as !== word) })
      if (!real.length) continue
      const senses = real.slice(0, pos === 'noun' ? 5 : 4).map((text) => {
        const g = text.slice(text.indexOf(' | ') + 3).trim(), q = g.search(/;\s*"/), say = g.match(/"([^"]{4,140})"/)
        // Its older examples name real people and nations, which don't belong in a story
        return [(q < 0 ? g : g.slice(0, q)).replace(/[;\s]+$/, ''), ...(say && !/(?!I\b|I')\b[A-Z]/.test(say[1]) ? [say[1]] : [])]
      })
      const key = word.replace(/[^a-z]/g, '').slice(0, 2).padEnd(2, '_'); if (!parts.has(key)) parts.set(key, Object.create(null))
      ;((parts.get(key)[word] ??= [])).push([name, senses])
    }
  }
  for (const [k, v] of parts) writeFileSync(`extras/dict/${k}.json`, JSON.stringify(v))
  cpSync('node_modules/wordnet-db/LICENSE', 'extras/dict/LICENSE'); writeFileSync('extras/dict/v', String(DICT))
}
if (process.argv[2]) for (const d of ['speech', 'dict']) cpSync(`extras/${d}`, `${process.argv[2]}/${d}`, { recursive: true })
