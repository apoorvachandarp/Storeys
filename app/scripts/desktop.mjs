// Puts the built pages into the desktop app. The iPhone-sized .woff copies of the fonts are left out: Chromium reads .woff2.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
rmSync('desktop/app', { recursive: true, force: true })
cpSync('dist', 'desktop/app', { recursive: true, filter: (f) => !/\.(woff|map)$/.test(f) && !f.endsWith('sw.js') })
// The one address the app may talk to
writeFileSync('desktop/app/relay.json', JSON.stringify({ url: process.env.STOREYS_RELAY ?? JSON.parse(readFileSync('relay.json', 'utf8')).url }))
