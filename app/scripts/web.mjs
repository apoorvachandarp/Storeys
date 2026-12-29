// Makes the website work without a connection: writes sw.js, which keeps the app's own files in the browser.
// Speech to text and the dictionary are kept the first time they are used.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
// The licences of everything the website hands out
const parts = [...Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies).filter((n) => !/\/(android|ios)$/.test(n)).map((n) => [n, `node_modules/${n}`]), ['foliate-js', 'vendor/foliate-js'], ['Transformers.js', 'node_modules/@huggingface/transformers'], ['ONNX Runtime', 'node_modules/onnxruntime-web']]
const texts = parts.map(([n, d]) => { const f = readdirSync(d).find((x) => /^licen[cs]e/i.test(x)); if (!f) console.warn(`No licence text in ${d}`); return f ? `${n}\n\n${readFileSync(`${d}/${f}`, 'utf8').trim()}` : `${n}: ${JSON.parse(readFileSync(`${d}/package.json`, 'utf8')).license}` })
writeFileSync('dist/licences.txt', ['Storeys includes these open-source parts. The licences for PDF.js and WordNet are also in pdf/LICENSE and dict/LICENSE. The speech model is Whisper base by OpenAI, under the Apache License 2.0.', ...texts].join('\n\n' + '='.repeat(72) + '\n\n') + '\n')
// The website may talk to the relay for reading together, and to nothing else. The apps don't get this.
const relay = process.env.STOREYS_RELAY ?? JSON.parse(readFileSync('relay.json', 'utf8')).url, page = readFileSync('dist/index.html', 'utf8'), rule = "connect-src 'self' blob:"
if (relay) { if (!page.includes(rule)) throw new Error('The rule for connections was not found in index.html'); writeFileSync('dist/index.html', page.replace(rule, `${rule} ${relay} ${relay.replace(/^http/, 'ws')}`)) } else console.warn('No relay address in relay.json, so this website has no reading together')
const all = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(5))
const later = /^(speech|dict|pdf|classics)\/|^licences\.txt$/, now = all.filter((f) => !later.test(f) && f !== 'sw.js' && !f.endsWith('.map') && !/\.woff$/.test(f)).sort()
const version = createHash('sha256').update(now.map((f) => f + createHash('sha256').update(readFileSync(`dist/${f}`)).digest('hex')).join()).digest('hex').slice(0, 12)
const kept = createHash('sha256').update(all.filter((f) => later.test(f)).sort().map((f) => f + readFileSync(`dist/${f}`).length).join()).digest('hex').slice(0, 12)
writeFileSync('dist/sw.js', `const APP = 'storeys-app-${version}', KEEP = 'storeys-keep-${kept}', FILES = ${JSON.stringify(now)}
addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
// A page that is still open with the version before this one may need its files, so that version is kept too
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => { const last = ks.filter((k) => k.startsWith('storeys-app-') && k !== APP).pop(); return Promise.all(ks.filter((k) => k.startsWith('storeys-') && k !== APP && k !== KEEP && k !== last).map((k) => caches.delete(k))) }).then(() => clients.claim())))
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL('./', location.href)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base.pathname)) return
  const path = u.pathname.slice(base.pathname.length), key = new URL(path || 'index.html', base).href
  e.respondWith((async () => {
    const hit = (await (await caches.open(APP)).match(key)) ?? (await (await caches.open(KEEP)).match(key)); if (hit) return hit
    const r = await fetch(e.request).catch(() => null)
    if (!r || r.status === 404) return (await caches.match(key)) ?? r ?? Response.error()
    if (r.status === 200 && ${later}.test(path)) { const copy = r.clone(); e.waitUntil(caches.open(KEEP).then((c) => c.put(key, copy)).catch(() => {})) }
    return r
  })())
})
`)
console.log(`Website ready in dist/: ${now.length} files kept for offline use, version ${version}`)
