import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
// Where the relay for reading together runs. Only the website may talk to it: scripts/web.mjs adds the address to the finished page's rules, and the apps keep blocking everything.
const relay: string = process.env.STOREYS_RELAY ?? JSON.parse(readFileSync('relay.json', 'utf8')).url
export default defineConfig({
  base: './',
  define: { __RELAY__: JSON.stringify(relay) },
  // The iPhone app needs iOS 26. The website and the Android app also run in browsers from about 2024 on.
  build: { target: ['safari18', 'chrome123', 'firefox128'], assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' },
  // Speech to text uses the small engine without a graphics card, and its file comes from extras/ instead of the bundle
  resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' }, conditions: ['onnxruntime-web-use-extern-wasm', 'module', 'browser', 'development|production'] },
  plugins: [{
    name: 'relay-while-developing', apply: 'serve',
    transformIndexHtml: (html) => (relay ? html.replace("connect-src 'self' blob:", `connect-src 'self' blob: ${relay} ${relay.replace(/^http/, 'ws')}`) : html),
  }, {
    name: 'extras-while-developing',
    configureServer(server) {
      server.middlewares.use(async (q, r, next) => {
        const m = /^\/(speech|dict)\/([\w./-]+)(\?.*)?$/.exec(q.url ?? ''); if (!m || m[2]!.includes('..')) return next()
        const { readFile } = await import('node:fs/promises'), f = `extras/${m[1]}/${m[2]}`
        try { const b = await readFile(f); r.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.wasm') ? 'application/wasm' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream'); r.end(b) } catch { r.statusCode = 404; r.end() }
      })
    },
  }],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
})
