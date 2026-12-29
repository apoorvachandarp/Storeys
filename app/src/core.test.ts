import { describe, expect, it } from 'vitest'
import { addSpan, addTime, charmProgress, findAll, findQuote, frontRow, namesIn, chapterName, sentenceAt, windowCount, windowFill, windowOf, windowStart, type Book } from './core'
describe('windows', () => {
  it('counts match the design', () => { expect(windowCount(70000)).toBe(36); expect(windowCount(210000)).toBe(48); expect(windowCount(560000)).toBe(48); expect(windowCount(500)).toBe(12); for (let w = 0; w < 5e5; w += 7000) expect(windowCount(w) % 6).toBe(0) })
  it('every window start falls in its own window', () => { for (const n of [12, 27, 60]) for (const c of [997, 632111]) for (let w = 0; w < n; w++) expect(windowOf(windowStart(w, c, n), c, n)).toBe(w) })
  it('lights in order, up to the furthest place read', () => { const f = windowFill(1500, 3000, 3); expect(f[0]).toBe(1); expect(f[1]).toBeCloseTo(0.5); expect(f[2]).toBe(0); expect(windowFill(3000, 3000, 3)).toEqual([1, 1, 1]) })
  it('joins stretches of reading', () => expect(addSpan(addSpan([], [0, 500]), [500, 1000])).toEqual([[0, 1000]]))
  it('names bare chapter numbers', () => { expect(chapterName('IV')).toBe('Chapter IV'); expect(chapterName('12.')).toBe('Chapter 12'); expect(chapterName('Civil')).toBe('Civil') })
  it('reading twice changes nothing', () => { const s = addSpan([[0, 900]], [100, 200]); expect(s).toEqual([[0, 900]]) })
})
describe('sentences', () => {
  const t = 'I met Mr. Darcy at noon. He said nothing! “Why?” I asked.  '
  const s = (i: number) => t.slice(...sentenceAt(t, i))
  it('keeps titles together', () => expect(s(12)).toBe('I met Mr. Darcy at noon.'))
  it('finds the middle one', () => expect(s(28)).toBe('He said nothing!'))
  it('ignores line endings in the file', () => expect(sentenceAt('I had the refusal of several\nfarms, and more. Then no.', 3)).toEqual([0, 45]))
  it('never returns outer spaces', () => { for (let i = 0; i < t.length; i++) expect(s(i)).toBe(s(i).trim()) })
})
describe('finding a quote again', () => {
  const t = 'It was so.  And   it was so. But then it was so again.'
  it('uses the words around it', () => { const r = findQuote(t, 'it was so', 'But then', 'again', 0)!; expect(t.slice(...r)).toBe('it was so'); expect(r[0]).toBe(t.indexOf('it was so again')) })
  it('ignores spacing changes', () => { const r = findQuote(t, 'And it was so.', '', '', 0)!; expect(t.slice(...r)).toBe('And   it was so.') })
  it('says when it is gone', () => expect(findQuote(t, 'missing words', '', '', 0)).toBeNull())
})
describe('time and charms', () => {
  const day = new Date(2026, 11, 20, 12).getTime(), min = 60000
  it('joins one sitting, splits a long pause', () => {
    let s = addTime([], 'a', day, min); s = addTime(s, 'a', day + 2 * min, min); expect(s).toHaveLength(1); expect(s[0]!.ms).toBe(2 * min)
    s = addTime(s, 'a', day + 60 * min, min); expect(s).toHaveLength(2)
  })
  it('unlocks from real reading', () => {
    const b: Book = { id: 'a', title: '', author: '', words: 70000, chars: 3600, sections: [], chapters: [], color: 0, status: 'reading', addedAt: 0, openedAt: 0, pos: 0, start: 0, lang: 'en', spans: [], far: 1000 }
    const s = [0, 1, 2, 3, 4].map((d) => ({ book: 'a', start: day + d * 864e5, ms: 15 * min }))
    const none = charmProgress([], [], [], false); expect([none.dog, none.cat]).toEqual([[1, 1], [0, 1]])
    const p = charmProgress([b], [], s, false); expect(p.cat).toEqual([1, 1]); expect(p.pigeon).toEqual([10, 10]); expect(p.teapot).toEqual([5, 5]); expect(p.snail).toEqual([1, 1]); expect(p.owl![0]).toBe(0)
  })
})
describe('the five in front', () => {
  const bk = (id: string, openedAt: number) => ({ id, openedAt, addedAt: 0 }) as Book, all = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => bk(id, 100 - i)), row = ['a', 'b', 'c', 'd', 'e']
  it('starts with the latest five', () => expect(frontRow([], all)).toEqual(row))
  it('opening one of them moves nothing', () => { for (const id of row) expect(frontRow(row, all.map((b) => (b.id === id ? bk(id, 999) : b)), id)).toEqual(row) })
  it('one from outside takes the place of the longest unopened', () => expect(frontRow(row, all.map((b) => (b.id === 'c' ? bk('c', 1) : b)), 'f')).toEqual(['a', 'b', 'f', 'd', 'e']))
  it('fills the gap after a book is removed', () => expect(frontRow(row, all.filter((b) => b.id !== 'b'))).toEqual(['a', 'c', 'd', 'e', 'f']))
})
describe('finding words', () => {
  const t = 'The  Café was\nshut. “Don’t go,” said Poirot. The cafe owner knew Poirot well, and Marple’s name.'
  it('ignores accents, capitals, line endings and quote marks', () => { expect(findAll(t, 'cafe', 9)).toHaveLength(2); expect(findAll(t, 'the cafe was shut', 9)[0]!.at).toBe(0); expect(findAll(t, "don't go", 9)[0]!.hit).toBe('Don’t go'); expect(findAll(t, '(', 9)).toEqual([]); expect(findAll(t, '.*', 9)).toEqual([]) })
  it('positions match the text', () => { for (const f of findAll(t, 'poirot', 9)) expect(t.slice(f.at, f.at + f.length)).toBe('Poirot') })
  it('collects names', () => expect(namesIn(t)).toEqual(['Poirot', 'Marple']))
})
