import { describe, expect, it } from 'vitest'
import { PARTS, SWATCHES, artOf, layersOf, original, readDress, someDog, surprise, toHex, toHsl } from './charm'
import { goodRoom } from './circle'
import { soundType } from './core'
import { CHARMS } from './theme'
const hex = /^#[0-9A-F]{6}$/i
describe('a dog of your own', () => {
  const pack = Array.from({ length: 400 }, (_, i) => someDog(`reader-${i}`))
  it('is always a proper dog', () => { for (const d of pack) { expect(d.c).toHaveLength(layersOf('dog').length); expect(d.c.every((x) => hex.test(x))).toBe(true); expect(d.p).toHaveLength(PARTS.length); d.p!.forEach((x, i) => expect(PARTS[i]![1][x]).toBeTruthy()); expect(readDress(d)).toEqual(d); expect(artOf('dog', d).every(([path, fill]) => path.length > 3 && hex.test(fill))).toBe(true) } })
  it('is rarely like another', () => { expect(new Set(pack.map((d) => JSON.stringify(d))).size).toBeGreaterThan(380); expect(new Set(pack.map((d) => d.c[0])).size).toBeGreaterThan(8); for (let i = 0; i < PARTS.length; i++) expect(new Set(pack.map((d) => d.p![i])).size).toBe(PARTS[i]![1].length - (PARTS[i]![0] === 'Neck' ? 1 : 0)) })
  it('always wears something round its neck', () => expect(pack.every((d) => d.p![4]! > 0)).toBe(true))
  it('stays the same for the same reader', () => expect(someDog('reader-7')).toEqual(pack[7]))
  it('never has eyes that disappear', () => { for (const d of pack) expect(Math.max(...[d.c[0]!, d.c[1]!].map((x) => Math.abs(toHsl(d.c[4]!)[2] - toHsl(x)[2])))).toBeGreaterThan(0.12) })
})
describe('dressing a charm', () => {
  it('works for every charm there is', () => { for (const { id } of CHARMS) { const d = original(id), n = layersOf(id).length; expect(d.c).toHaveLength(n); expect(new Set(artOf(id).map((x) => x[2])).size).toBeGreaterThan(0); const now = surprise(id, d); expect(now.c).toHaveLength(n); expect(readDress(now)).toEqual(now); const last = { ...d, c: [...d.c.slice(0, -1), '#123456'] }; expect(artOf(id, last).some((x) => x[1] === '#123456')).toBe(true) } })
  it('draws something for a charm it doesn’t know', () => { expect(artOf('dragon').length).toBeGreaterThan(0); expect(artOf('cat', { c: ['#FFFFFF'] }).every((x) => !!x[1])).toBe(true) })
  it('refuses what isn’t a look', () => { for (const x of [null, 'red', {}, { c: 'red' }, { c: ['red'] }, { c: ['#12345'] }, { c: ['url(x)'] }, { c: [] }]) expect(readDress(x)).toBeUndefined(); const odd = readDress({ c: ['#FFFFFF'], p: [99, -1, 'x'], extra: 1 }); if (odd) { expect(artOf('dog', odd).length).toBeGreaterThan(3); expect(odd).not.toHaveProperty('extra') } })
  it('mixes colours there and back', () => { for (const [c] of SWATCHES) { const [h, s, l] = toHsl(c), b = toHex(h, s, l); for (let i = 1; i < 7; i += 2) expect(Math.abs(parseInt(b.slice(i, i + 2), 16) - parseInt(c.slice(i, i + 2), 16))).toBeLessThan(3) } })
  it('comes along with a friend, and isn’t trusted blindly', () => {
    const copy = { title: 'Walden', author: '', chars: 100, words: 20, lang: 'en' }, room = (look: unknown) => goodRoom({ id: 'room-00000000000000001', secret: 's'.repeat(22), me: 'me-00000001', token: 't', own: 'o', book: '', copy, who: 'one', maker: 'me-00000001', seats: 2, made: 1, born: 1, seq: 1, notes: [], feels: [], plans: [], dirty: [], up: [], want: [], people: [{ id: 'ben-0000001', name: 'Ben', charm: 'dog', look, tz: 0, copy: null, joined: 1, on: true }] })!
    expect(room(someDog('x')).people[0]!.look).toEqual(someDog('x')); expect(room({ c: ['javascript:1'] }).people[0]!.look).toBeUndefined(); expect(room(undefined).people[0]!.look).toBeUndefined()
  })
})
describe('what a recording really is', () => {
  const at = (s: string, n = 0) => new Uint8Array([...Array(n).fill(0), ...[...s].map((c) => c.charCodeAt(0))])
  it('goes by how it begins', () => { expect(soundType(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))).toBe('audio/webm'); expect(soundType(at('OggS'))).toBe('audio/ogg'); expect(soundType(at('RIFF'))).toBe('audio/wav'); expect(soundType(at('ftypM4A ', 4))).toBe('audio/mp4'); expect(soundType(new Uint8Array())).toBe('audio/mp4') })
})
