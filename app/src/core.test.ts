import { describe, expect, it } from 'vitest'
import { stems } from './dict'
import { distinct, CELLS, cellAt, sameBook, addSpan, addTime, charmProgress, findAll, findQuote, linesIn, pickOf, frontRow, namesIn, chapterName, sentenceAt, windowCount, windowFill, windowOf, windowStart, type Book, signName } from './core'
import { bubbleAt, panelsOf } from './panels'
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
  it('starts at the beginning of a word, except in languages without spaces', () => { const s = 'Ponds near the mill-pond made him despond over his correspondence. 彼は池のほとりに立った。Über-pond, 2pond.'; expect(findAll(s, 'pond', 9).map((f) => s.slice(f.at, f.at + 5))).toEqual(['Ponds', 'pond ', 'pond,']); expect(findAll(s, 'ほとり', 9)).toHaveLength(1); expect(findAll(s, 'uber', 9)).toHaveLength(1); expect(findAll(s, '-pond', 9)).toHaveLength(2) })
  it('positions match the text', () => { for (const f of findAll(t, 'poirot', 9)) expect(t.slice(f.at, f.at + f.length)).toBe('Poirot') })
  it('collects names', () => expect(namesIn(t)).toEqual(['Poirot', 'Marple']))
})
describe('pictures', () => {
  it('every spot has a place in the text', () => { expect(cellAt({ x: 0, y: 0 })).toBe(0); expect(cellAt({ x: 1, y: 1 })).toBe(CELLS - 1); expect(cellAt({ x: 0.5, y: 0.25 })).toBe(9 * 24 + 12) })
  it('two comics of the same length are not the same book', () => { const a = { chars: 864, words: 200 }; expect(sameBook({ ...a, print: 'x' }, { ...a, print: 'y' })).toBe(false); expect(sameBook({ ...a, print: 'x' }, { ...a, print: 'x' })).toBe(true); expect(sameBook(a, a)).toBe(true) })
})

describe('the street', () => {
  it('gives five books five colours and leaves the rest alone', () => {
    const got = distinct([['a', 1], ['b', 2], ['c', 2], ['d', 3], ['e', 4]].map(([id, color]) => ({ id: id as string, color: color as number })))
    expect([...got.values()].sort()).toEqual([0, 1, 2, 3, 4]); expect(got.get('b')).toBe(2); expect(got.get('c')).toBe(0)
  })
})
describe('comic pages', () => {
  const page = (paper: number) => { const w = 420, h = 640, data = new Uint8ClampedArray(w * h * 4).fill(paper); const box = (l: number, t: number, r: number, b: number, c: number) => { for (let y = t; y < b; y++) for (let x = l; x < r; x++) data.fill(c, (y * w + x) * 4, (y * w + x) * 4 + 3) }; return { w, h, data, box } }
  for (const paper of [255, 0]) it(`finds panels in reading order on ${paper ? 'white' : 'black'} paper`, () => {
    const p = page(paper); p.box(12, 12, 408, 200, 120); p.box(12, 212, 204, 420, 90); p.box(216, 212, 408, 420, 140); p.box(12, 432, 408, 628, 110)
    const got = panelsOf(p); expect(got.length).toBe(4); expect(got[1]!.x).toBeLessThan(0.1); expect(got[2]!.x).toBeGreaterThan(0.45); expect(got[1]!.y).toBeCloseTo(got[2]!.y, 1); expect(got[3]!.y).toBeGreaterThan(0.6)
  })
  it('finds no panels on a page that is one picture', () => { const p = page(110); expect(panelsOf(p)).toEqual([]) })
  it('finds a bubble with lettering, and not a blank shape', () => {
    const p = page(110); p.box(100, 100, 220, 160, 255); for (let i = 0; i < 9; i++) p.box(112 + i * 11, 118, 119 + i * 11, 127, 20); p.box(100, 300, 220, 360, 255)
    const b = bubbleAt(p, 160 / 420, 142 / 640)!; expect(b.x * 420).toBeGreaterThan(90); expect(b.w * 420).toBeLessThan(140)
    expect(bubbleAt(p, 160 / 420, 330 / 640)).toBeNull(); expect(bubbleAt(p, 0.9, 0.9)).toBeNull()
  })
})

describe('dictionary', () => {
  it('finds the listed form of a word', () => {
    const has = (w: string, x: string) => expect(stems(w), w).toContain(x)
    for (const [w, x] of [['doors', 'door'], ['Alice’s', 'alice'], ['“ran', 'run'], ['stopped', 'stop'], ['making', 'make'], ['cities', 'city'], ['wolves', 'wolf'], ['happiest', 'happy'], ['quickly', 'quick'], ['lying', 'lie'], ['bigger', 'big'], ['children', 'child'], ['calling', 'call'], ['nicer', 'nice'], ['couldn’t', 'could']] as const) has(w, x)
  })
  it('tries the word as written first', () => expect(stems('Glasses')[0]).toBe('glasses'))
  it('has nothing for marks and numbers', () => expect(stems('—1865,')).toEqual([]))
})
describe('lines worth meeting again', () => {
  const t = 'It rained. Time and love are the two things nobody in this world can buy. He looked at the door and then he sat down again on the bench. “We never learned to love the winter,” said Anna, and she closed the heavy door. Nobody saw Mr. Harrow come down the long hill that evening with his dog. CHAPTER II. The Letter Everything she had hoped for was in it that morning. “I will wait for you at the old bridge until the lamps go out, and. Short one. '
  const l = linesIn(t).map((x) => x.text)
  it('puts the ones that say something first', () => expect(l[0]).toBe('Time and love are the two things nobody in this world can buy.'))
  it('leaves out headings, halves of conversations and sentences cut at a title', () => { expect(l.join(' ')).not.toMatch(/CHAPTER|Harrow|old bridge|Short one/) })
  it('gives places that match the text', () => { for (const x of linesIn(t)) expect(t.slice(x.at, x.at + x.length).trim()).toBe(x.text) })
  it('stays the same all day', () => { expect(pickOf('2026-1-2')).toBe(pickOf('2026-1-2')); expect(pickOf('2026-1-2')).not.toBe(pickOf('2026-1-3')) })
})

it('a sign leaves out the author when the file name repeats it', () => {
  expect(signName('Ex Machina Issue 21 Smoke Smoke Chapter One - Brian K Vaughan', 'Brian K Vaughan')).toBe('Ex Machina Issue 21 Smoke Smoke Chapter One')
  expect(signName('Agatha Christie: The Murder at the Vicarage', 'agatha christie')).toBe('The Murder at the Vicarage')
  expect(signName('Walden by Henry David Thoreau', 'Henry David Thoreau')).toBe('Walden')
  for (const [t, a] of [['Steve Jobs', 'Steve Jobs'], ['The Diary of Anne Frank', 'Anne Frank'], ['Walden', ''], ['Standby Me', 'Me']] as const) expect(signName(t, a)).toBe(t)
})
