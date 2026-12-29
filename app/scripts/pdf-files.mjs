// Copies the files the PDF reader fetches while it works: fonts, character tables and picture decoders.
import { cpSync, mkdirSync, rmSync } from 'node:fs'
const from = 'node_modules/pdfjs-dist', to = 'public/pdf'
rmSync(to, { recursive: true, force: true }); mkdirSync(`${to}/wasm`, { recursive: true })
for (const d of ['cmaps', 'standard_fonts']) cpSync(`${from}/${d}`, `${to}/${d}`, { recursive: true })
for (const f of ['openjpeg.wasm', 'openjpeg_nowasm_fallback.js', 'qcms_bg.wasm', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_OPENJPEG', 'LICENSE_QCMS', 'LICENSE_PDFJS_QCMS']) cpSync(`${from}/wasm/${f}`, `${to}/wasm/${f}`)
cpSync(`${from}/build/pdf.worker.min.mjs`, `${to}/worker.js`) // .js, so every web view knows what it is
cpSync(`${from}/LICENSE`, `${to}/LICENSE`)
