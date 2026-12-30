// What a charm looks like. Every layer has a colour the reader can change, and every dog is put together from its own parts, so no two readers start with the same one.
import { CHARMS } from './theme'

/** The reader's own version of a charm: a colour for each layer, and for a dog which parts it has. */
export interface Dress { c: string[]; p?: number[] }
/** What the layers are called, in the order they're drawn. */
const LAYERS: Record<string, string[]> = {
  dog: ['Coat', 'Markings', 'Ears', 'Neck', 'Eyes', 'Nose'], cat: ['Fur', 'Eyes'], pigeon: ['Feet', 'Feathers', 'Wing', 'Eye'], snail: ['Body', 'Shell', 'Spiral'], rabbit: ['Fur', 'Tail', 'Eye'], teapot: ['Pot', 'Lid', 'Flower'], owl: ['Feathers', 'Face', 'Eyes', 'Beak'],
  tortoise: ['Skin', 'Shell', 'Pattern', 'Eye'], lantern: ['Frame', 'Glass', 'Flame'], fox: ['Fur', 'Chest', 'Eyes and nose'], hedgehog: ['Spines', 'Face', 'Eyes and nose'], ghost: ['Sheet', 'Face'], robot: ['Body', 'Light', 'Eyes and screen'],
  lovebirds: ['Branch', 'First bird', 'Second bird', 'First head', 'Second head', 'Eyes', 'Beaks'], balloon: ['Balloon', 'Stripe', 'Basket'], whale: ['Back', 'Belly', 'Eye', 'Water'],
}
const find = (id: string) => CHARMS.find((c) => c.id === id) ?? CHARMS[0]!
export const layersOf = (id: string) => LAYERS[id] ?? find(id).paths.map((_, i) => `Colour ${i + 1}`)

// ---- the dog. The head and neck move with the build, so ears, collar and nose are drawn from where the head is.
interface Build { body: string; /** how far the head is from where it usually is */ x: number; y: number; /** where the tail starts */ tail: [number, number]; saddle: string; spots: string; socks: string; neck: [x: number, y: number, w: number] }
const BUILDS: Build[] = [
  { body: 'M12 48V34c0-5 4-8 10-8h4V14c0-4 3-6 7-6h5c3 0 5 2 6 5l3 2c1 4-2 7-6 7h-3v26h-6V38H18v10z', x: 0, y: 0, tail: [13, 36], saddle: 'M12.500 32c1-4 5-6 9.500-6h4v7c-3 3-10 4-13.500-1z', spots: 'M17 32a2.600 2.600 0 1 0 .1 0zM24 28.500a2 2 0 1 0 .1 0zM35 33a2.300 2.300 0 1 0 .1 0zM15 39.500a1.700 1.700 0 1 0 .1 0z', socks: 'M12 42h6v6h-6zM32 42h6v6h-6z', neck: [25.5, 22, 13] },
  // long and low
  { body: 'M4 48V39c0-5 4-7 9-7h13V20c0-4 3-6 7-6h5c3 0 5 2 6 5l3 2c1 4-2 7-6 7h-3v20h-6v-5H10v5z', x: 0, y: 6, tail: [5, 40], saddle: 'M5 37c1-3 4-5 8-5h11v5c-5 3-14 3-19 0z', spots: 'M9 36a2.400 2.400 0 1 0 .1 0zM16 33.500a2 2 0 1 0 .1 0zM22 37a2.200 2.200 0 1 0 .1 0zM35 36a2 2 0 1 0 .1 0z', socks: 'M4 44h6v4H4zM32 44h6v4h-6z', neck: [25.5, 28, 13] },
  // short and sturdy
  { body: 'M9 48V34c0-6 5-9 12-9h4V16c0-5 4-7 9-7h4c5 0 7 3 7 6l2 2c0 5-3 8-8 8v23h-8V41H17v7z', x: 0, y: 1, tail: [10, 36], saddle: 'M9.500 32c1-5 6-7 11.500-7h4v8c-4 3-12 3-15.500-1z', spots: 'M14 32a3 3 0 1 0 .1 0zM22 28.500a2.200 2.200 0 1 0 .1 0zM35 33a2.600 2.600 0 1 0 .1 0zM13 41a1.800 1.800 0 1 0 .1 0z', socks: 'M9 43h8v5H9zM31 43h8v5h-8z', neck: [24.5, 24.500, 15] },
]
const at = (x: number, y: number) => `M${x} ${y}`
const EARS: ((x: number, y: number) => string)[] = [
  (x, y) => `${at(29 + x, 9 + y)}c-7 1-8 9-6 16 5 0 8-5 8-9z`,
  (x, y) => `${at(27 + x, 13 + y)}l-1.500-13 9.500 8.500zM${34.500 + x} ${8.500 + y}l4-7.500 3 8.500z`,
  (x, y) => `${at(31 + x, 9 + y)}c-8-1-11 7-11 17 0 5 7 5 8 0 1-6 5-9 3-17z`,
  (x, y) => `${at(26.5 + x, 15 + y)}l-3-10c5-2 10 0 13 3-1 5-5 8-10 7z`,
  (x, y) => `${at(20 + x, 15 + y)}a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0zM${30 + x} ${6 + y}a5 5 0 1 0 10 0a5 5 0 1 0-10 0z`,
]
const TAILS: ((x: number, y: number) => string)[] = [
  (x, y) => `${at(x, y)}c-7-2-9-8-7-13l4 1c0 4 2 6 6 7z`,
  (x, y) => `${at(x + 1, y - 1)}c-9 1-12-5-9-10 3-5 10-3 9 2-1 4-5 4-6 1-1 3 3 4 6 2z`,
  (x, y) => `${at(x + 1, y - 1)}l-7-5 2.500-4 7.500 4z`,
  (x, y) => `${at(x + 1, y + 1)}c-10 1-13-8-9-18 2 4 5 3 6 7 1 3 3 4 5 4z`,
]
const NECKS: ((n: Build['neck']) => string)[] = [
  () => '',
  ([x, y, w]) => `M${x} ${y}h${w}v3.500h-${w}zM${x + w / 2 + 1} ${y + 3}a2.400 2.400 0 1 0 .1 0z`,
  ([x, y, w]) => `M${x} ${y}h${w}v2.500l-4 8-${w - 4}-8z`,
  ([x, y, w]) => `M${x - 0.5} ${y}h${w + 1}v4.500h-${w - 5}v8h-5v-8h-1z`,
]
/** The kinds of dog there are, as the reader sees them. */
export const PARTS: [name: string, choices: string[]][] = [['Build', ['Slim', 'Long and low', 'Sturdy']], ['Ears', ['Floppy', 'Pointed', 'Long', 'Folded', 'Curly']], ['Tail', ['Up', 'Curled', 'Short', 'Bushy']], ['Markings', ['None', 'Saddle', 'Spots', 'Socks', 'Eye patch']], ['Neck', ['Nothing', 'Collar', 'Bandana', 'Scarf']]]
const DARK = '#2B1420', DOG: Required<Dress> = { c: ['#D08643', '#F3D3A0', '#6E3B1E', '#E0304F', DARK, DARK], p: [0, 0, 0, 0, 0] }
function dog(l: Dress): [string, string, number][] {
  const p = PARTS.map(([, c], i) => ((l.p?.[i] ?? 0) % c.length)), b = BUILDS[p[0]!]!, [x, y] = [b.x, b.y], k = (i: number) => l.c[i] ?? DOG.c[i]!
  const marks = ['', b.saddle, b.spots, b.socks, `M${33 + x} ${8.500 + y}h5c3 0 5 2 5.500 5-1 5-9 6-11 2-1-3-1-5 .5-7z`][p[3]!]!
  return ([[b.body + TAILS[p[2]!]!(...b.tail), k(0)], [marks, k(1)], [EARS[p[1]!]!(x, y), k(2)], [NECKS[p[4]!]!(b.neck), k(3)], [`M${36 + x} ${13 + y}h3v4h-3z`, k(4)], [`M${43 + x} ${15 + y}h5v4h-5z`, k(5)]] as [string, string][]).map(([d, f], i): [string, string, number] => [d, f, i]).filter(([d]) => d)
}
/** The charm as shapes with their colours, from back to front, and which layer each one is. */
export function artOf(id: string, l?: Dress): [d: string, fill: string, layer: number][] {
  if (id === 'dog') return dog(l ?? DOG)
  return find(id).paths.map(([d, f], i) => [d, l?.c[i] ?? f, i])
}
export const original = (id: string): Dress => (id === 'dog' ? { c: [...DOG.c], p: [...DOG.p] } : { c: find(id).paths.map((p) => p[1]) })

// ---- chance
/** The same words always give the same numbers, so someone without a look of their own still looks the same everywhere. */
export function dice(seed: string) { let h = 1779033703 ^ seed.length; for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
/** Coat, markings and ears that go together. */
const COATS = [['#D08643', '#F3D3A0', '#6E3B1E'], ['#7A4A2C', '#D9A066', '#4A2814'], ['#EBCB98', '#FFF6E6', '#B9793F'], ['#E6DFD6', '#7B5A48', '#6B4A3A'], ['#4A4658', '#E6DFD6', '#2B2838'], ['#7C8CA6', '#E3E8F0', '#4A5872'], ['#C4572B', '#F9E4CC', '#81351A'], ['#D99A80', '#FFEEDF', '#A35E49'], ['#A9AFBC', '#F1F2F5', '#626A7C'], ['#352F42', '#D08643', '#1F1A29'], ['#6C8BD9', '#DCE6FF', '#3C56A3'], ['#9C6BC4', '#EADAFA', '#653C8C'], ['#63B897', '#DDF5EA', '#2B7A63'], ['#E58BA5', '#FFE3EC', '#AD4C6E'], ['#E9B44C', '#FFF1C9', '#A8701F']]
const NECK = ['#E0304F', '#2F8FA3', '#FFC94D', '#5E8FD0', '#6FAF4E', '#9C6BC4', '#F0692E', '#F08CB4', '#FFF6E6']
/** A dog nobody else is likely to have. */
export function someDog(seed: string = crypto.randomUUID()): Dress {
  const r = dice(seed), one = <X,>(l: X[]) => l[Math.floor(r() * l.length)]!, [coat, marks, ears] = one(COATS), p = PARTS.map(([, c]) => Math.floor(r() * c.length))
  if (!p[4]) p[4] = 1 + Math.floor(r() * 3) // something round its neck, in a colour that isn't the coat's
  // Dark eyes would be lost on a dark face
  return { c: [coat!, marks!, ears!, one(NECK.filter((n) => n !== coat)), toHsl(p[3] === 4 ? marks! : coat!)[2] < 0.35 ? '#FFE79A' : DARK, DARK], p }
}
/** Everything you can choose without mixing a colour yourself. */
export const SWATCHES: [colour: string, name: string][] = [['#2B1420', 'Ink'], ['#4A4658', 'Slate'], ['#8C9BB0', 'Steel'], ['#E6DFD6', 'Ash'], ['#FFF6E6', 'Cream'], ['#7A4A2C', 'Brown'], ['#D08643', 'Caramel'], ['#E9B44C', 'Gold'], ['#FFE79A', 'Lemon'], ['#F0692E', 'Orange'], ['#E0304F', 'Red'], ['#E58BA5', 'Pink'], ['#9C6BC4', 'Purple'], ['#5E8FD0', 'Blue'], ['#2F8FA3', 'Teal'], ['#4FA06B', 'Green']]
/** Other colours for any charm. Eyes stay dark or bright enough to be seen. */
export function surprise(id: string, had?: Dress): Dress {
  if (id === 'dog') return someDog()
  const plain = original(id), names = layersOf(id), used = new Set<string>(), r = dice(crypto.randomUUID()), l = plain.c.map((c, i) => { if (/^Eyes?\b|^Beak/.test(names[i]!)) return c; const free = SWATCHES.slice(1).map(([s]) => s).filter((s) => !used.has(s) && s !== had?.c[i]), x = free[Math.floor(r() * free.length)]!; used.add(x); return x })
  return { c: l }
}
const HEX = /^#[0-9a-f]{6}$/i
/** A look that came from somebody else’s device. Only colours and small numbers get through. */
export function readDress(x: any): Dress | undefined {
  if (!Array.isArray(x?.c) || !x.c.length || x.c.length > 9 || !x.c.every((c: unknown) => typeof c === 'string' && HEX.test(c))) return
  const p = Array.isArray(x.p) && x.p.length <= 9 && x.p.every((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 30) ? (x.p as number[]) : undefined
  return { c: [...x.c], ...(p && { p: [...p] }) }
}

// ---- mixing a colour
export function toHsl(hex: string): [h: number, s: number, l: number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number], hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2
  const h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]
}
export const toHex = (h: number, s: number, l: number) => '#' + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0') }).join('').toUpperCase()
