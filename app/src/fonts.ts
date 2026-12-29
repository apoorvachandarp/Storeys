// The typefaces a book can be set in. All are bundled, so nothing is fetched while you read.
const files = import.meta.glob<string>([
  '../node_modules/@fontsource/{literata,eb-garamond,lora,merriweather,atkinson-hyperlegible-next,gentium-book-plus}/files/*-latin-{400,700}-{normal,italic}.woff2',
  '../node_modules/@fontsource/{literata,eb-garamond,lora,merriweather,atkinson-hyperlegible-next,gentium-book-plus}/files/*-latin-ext-{400,700}-{normal,italic}.woff2',
  '../node_modules/@fontsource/opendyslexic/files/opendyslexic-latin-{400,700}-{normal,italic}.woff2',
  '../node_modules/@fontsource/gabarito/files/gabarito-latin{,-ext}-{500,700}-normal.woff2',
], { query: '?url', import: 'default', eager: true })

/** `fit` evens out how large each typeface looks at the same size. */
export interface Face { id: string; name: string; kind: string; pack: string; fit: number; rest: string }
export const FACES: Face[] = [
  { id: 'gentium', name: 'Gentium', kind: 'Classic', pack: 'gentium-book-plus', fit: 1, rest: 'Georgia,serif' },
  { id: 'literata', name: 'Literata', kind: 'Made for screens', pack: 'literata', fit: 0.95, rest: 'Georgia,serif' },
  { id: 'garamond', name: 'Garamond', kind: 'Old style', pack: 'eb-garamond', fit: 1.1, rest: 'Georgia,serif' },
  { id: 'lora', name: 'Lora', kind: 'Brushed', pack: 'lora', fit: 0.96, rest: 'Georgia,serif' },
  { id: 'merriweather', name: 'Merriweather', kind: 'Sturdy', pack: 'merriweather', fit: 0.9, rest: 'Georgia,serif' },
  { id: 'gabarito', name: 'Gabarito', kind: 'Rounded', pack: 'gabarito', fit: 1, rest: 'system-ui,sans-serif' },
  { id: 'system', name: 'System', kind: 'Plain', pack: '', fit: 0.95, rest: 'system-ui,sans-serif' },
  { id: 'atkinson', name: 'Atkinson', kind: 'Easy to tell apart', pack: 'atkinson-hyperlegible-next', fit: 0.98, rest: 'system-ui,sans-serif' },
  { id: 'dyslexic', name: 'OpenDyslexic', kind: 'Weighted letters', pack: 'opendyslexic', fit: 0.84, rest: 'system-ui,sans-serif' },
  { id: 'book', name: 'Book’s own', kind: 'As published', pack: '', fit: 1, rest: 'Georgia,serif' },
]
export const faceOf = (id: string) => FACES.find((f) => f.id === id) ?? FACES[0]!
export const family = (f: Face) => (f.pack ? `"St ${f.name}",${f.rest}` : f.rest)
const EXT = 'unicode-range:U+0100-02BA,U+1E00-1EFF,U+20A0-20C0,U+2C60-2C7F,U+A720-A7FF;'
/** The rules that load a typeface. A phone only reads the files it needs. */
export const faceCss = (f: Face) => !f.pack ? '' : Object.entries(files).filter(([p]) => p.includes(`/${f.pack}/`)).map(([p, url]) => {
  const [, weight, style] = p.match(/-(\d+)-(normal|italic)\.woff2$/)!
  return `@font-face{font-family:"St ${f.name}";src:url("${new URL(url, location.href)}") format("woff2");font-weight:${weight === '500' ? 400 : weight};font-style:${style};${p.includes('latin-ext') ? EXT : ''}}`
}).join('')
