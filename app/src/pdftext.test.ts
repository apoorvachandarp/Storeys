import { describe, expect, it } from 'vitest'
import { blocksOf, garbled, type Bit, type TextPage } from './pdftext'
const line = (s: string, x: number, y: number, size = 10, more: Partial<Bit> = {}): Bit => ({ s, x, y, w: s.length * size * 0.5, size, ...more })
const page = (page: number, bits: Bit[], figs: TextPage['figs'] = []): TextPage => ({ page, w: 400, h: 600, bits, figs })
const FULL = 'a line of words that goes all the way over to the edge' // 54 letters, 270 wide
const texts = (p: TextPage[]) => blocksOf(p).map((b) => b.text)
describe('a PDF becomes text', () => {
  it('joins lines and broken words', () => expect(texts([page(1, [line(FULL, 60, 100), line('and then the remark-', 60, 112), line('able thing went on and on until the end of the line.', 60, 124)])])).toEqual([`${FULL} and then the remarkable thing went on and on until the end of the line.`]))
  it('keeps a hyphen the book uses elsewhere', () => expect(texts([page(1, [line('a well-known fact, and it is still a very well-', 60, 100), line('known fact today.', 60, 112)])])[0]).toContain('very well-known fact'))
  it('starts a paragraph at an indent and after a gap', () => expect(texts([page(1, [line(FULL, 60, 100), line(FULL, 60, 112), line('Then a new one began and it was as long as the others', 75, 124), line(FULL, 60, 136), line(FULL, 60, 170)])])).toHaveLength(3))
  it('starts a paragraph after a short last line', () => expect(texts([page(1, [line(FULL, 60, 100), line('ended here.', 60, 112), line(FULL, 60, 124), line(FULL, 60, 136)])])).toHaveLength(2))
  it('drops running titles and page numbers, and carries a sentence over the page', () => {
    const p = [1, 2, 3].map((n) => page(n, [line('MY BOOK', 170, 30), line(`${FULL}`, 60, 100), line(FULL, 60, 112), line(String(n), 195, 580)]))
    const t = texts(p); expect(t).toHaveLength(1); expect(t[0]).not.toMatch(/MY BOOK|\d/)
  })
  it('reads two columns one after the other', () => { const t = texts([page(1, [line('left one is here', 40, 100), line('left two is here', 40, 112), line('right one is here', 220, 100), line('right two.', 220, 112)])]); expect(t.join(' ')).toBe('left one is here left two is here right one is here right two.') })
  it('ignores the odd spaces in a scan', () => expect(texts([page(1, [line('are', 60, 100), { s: ' ', x: 75, y: 100, w: 300, size: 10 }, line('you ready?', 80, 100)])])).toEqual(['are you ready?']))
  it('finds headings', () => expect(blocksOf([page(1, [line('Chapter One', 60, 60, 18), line(FULL, 60, 100), line(FULL, 60, 112)])]).map((b) => b.kind)).toEqual(['h2', 'p']))
  it('puts a large first letter back on its word', () => expect(texts([page(1, [line('T', 60, 118, 34), line('here was a time when all of it was only one long line', 85, 100), line('of plain words.', 85, 112)])])[0]).toMatch(/^There was a time/))
  it('keeps pictures between the words around them', () => expect(blocksOf([page(1, [line('Before it all.', 60, 100), line('After it all.', 60, 400)], [{ src: 'a.jpg', x: 60, y: 150, w: 200, h: 200 }])]).map((b) => b.kind)).toEqual(['p', 'fig', 'p']))
  it('keeps italics and is safe to put on a page', () => expect(blocksOf([page(1, [line('a < b & ', 60, 100), line('so', 101, 100, 10, { italic: true })])])[0]!.html).toBe('a &lt; b &amp; <i>so</i>'))
  it('notices text that means nothing', () => { expect(garbled('\ue001\ue002\ue003\ue004'.repeat(10))).toBe(true); expect(garbled('Plain English words, thank you.')).toBe(false) })
})
