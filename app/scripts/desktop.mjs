// Puts the built pages into the desktop app. The iPhone-sized .woff copies of the fonts are left out: Chromium reads .woff2.
import { cpSync, rmSync } from 'node:fs'
rmSync('desktop/app', { recursive: true, force: true })
cpSync('dist', 'desktop/app', { recursive: true, filter: (f) => !/\.(woff|map)$/.test(f) && !f.endsWith('sw.js') })
