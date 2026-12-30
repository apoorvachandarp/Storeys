import { describe, expect, it } from 'vitest'
import { circles, goodRoom } from './circle'
const id = (n: number) => `room-${String(n).padStart(17, '0')}`, copy = { title: 'Walden', author: 'Henry David Thoreau', chars: 100, words: 20, lang: 'en' }
const room = (n: number, more = {}) => ({ id: id(n), secret: 's'.repeat(22), me: 'me-00000001', token: 't', own: 'o', book: '', copy, who: 'one', maker: 'me-00000001', seats: 2, made: n, born: 1, seq: 1, people: [{ id: 'ben-0000001', name: 'Ben', charm: 'cat', tz: 0, copy: null, joined: 1, on: true, here: null, keys: ['ben'], days: ['2026-12-30'] }], notes: [], feels: [], plans: [], dirty: [], up: [], want: [], share: true, show: true, place: true, asked: 0, readAt: 0, ...more })
describe('a shared book in a backup', () => {
  it('keeps what belongs to a friend', () => {
    const r = goodRoom(room(1, { tint: 2, proof: [['a', 'b']], days: ['2026-12-29'], asks: [{ id: id(9), by: 'ben-0000001', secret: 'x'.repeat(22), copy }], no: [id(8)] }))!
    expect(r.people[0]).toMatchObject({ on: false, keys: ['ben'], days: ['2026-12-30'] }); expect(r).toMatchObject({ tint: 2, proof: [['a', 'b']], days: ['2026-12-29'], no: [id(8)] }); expect(r.asks).toHaveLength(1)
    expect(circles([r, goodRoom(room(2))!])).toHaveLength(1)
  })
  it('takes one from version 2.0', () => { const x: any = room(1); delete x.people[0].keys; delete x.people[0].days; const r = goodRoom(x)!; expect(r.proof).toBeUndefined(); expect(circles([r])).toHaveLength(1) })
  it('knows a book that went on to a club, and a club that still waits', () => {
    expect(goodRoom(room(1, { moved: id(7), old: [id(8), 3], book: '' }))).toMatchObject({ moved: id(7), old: [id(8)], book: '' }); expect(goodRoom(room(2, { from: id(1), asking: true, fresh: true }))).toMatchObject({ from: id(1), asking: true, fresh: true })
    const r = goodRoom(room(3, { from: 5, moved: {}, old: 'all' }))!; expect(r.from).toBeUndefined(); expect(r.moved).toBeUndefined(); expect(r.old ?? []).toEqual([])
    // The thread keeps two friends together, even with no book in it
    expect(circles([goodRoom(room(1, { moved: id(7), book: '' }))!, goodRoom(room(2))!])).toHaveLength(1)
  })
  it('throws out what makes no sense', () => {
    const r = goodRoom(room(1, { tint: 'red', pal: 5, same: {}, asks: [{ id: 1 }, null, 'x'], no: 'all', proof: [['a'], 7], days: 'today', club: { a: 1 }, people: [{ id: 'ben-0000001', name: 'Ben', keys: { length: 9 }, days: 4 }] }))!
    expect(r).toMatchObject({ asks: [], no: [], proof: [] }); for (const k of ['tint', 'pal', 'same', 'days', 'club'] as const) expect(r[k]).toBeUndefined(); expect(r.people[0]!.keys).toEqual([]); expect(() => circles([r])).not.toThrow()
  })
})
