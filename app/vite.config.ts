import { defineConfig } from 'vite'
export default defineConfig({ base: './', build: { target: 'safari26', assetsInlineLimit: 0, modulePreload: { polyfill: false } }, oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } } })
