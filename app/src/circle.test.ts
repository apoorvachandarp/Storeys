import { describe, expect, it } from 'vitest'
import { addressOf, deviceLink, from64, inviteLink, keyOf, lock, lockUp, newSelf, openUp, random, readInvite, to64, unlock, vouch, vouched } from './lock'
import { apart, askNow, bookAt, bookId, circles, crews, goes, goodRoom, here, there, cleanName, mate, paint, readAsk, readDays, together7, dayText, inOrder, named, opens, planOf, questionNo, readFeel, readHere, readNote, sameLine, sealed, splitPlace, placeOf, tintOf, TINTS, type Person, type Room, type Theirs } from './circle'
import { dayKey, sentenceAt } from './core'

const note = (o: Partial<Theirs> = {}): Theirs => ({ id: 'note-0001', by: 'maya-0001', book: 'b', section: 0, start: 100, end: 140, quote: 'q', before: '', after: '', kind: 'text', text: 't', state: 'done', at: 5, relived: 0, from: { section: 0, start: 100, end: 140, o: 0.1, c: [1000, 200] }, ...o })
const person = (id: string, joined: number, o: Partial<Person> = {}): Person => ({ id, name: id, charm: 'cat', tz: 0, copy: null, joined, on: false, here: null, ...o })
const room = (o: Partial<Room> = {}): Room => ({ id: 'room', secret: '', me: 'me-000001', token: '', own: '', book: 'b', copy: { title: '', author: '', chars: 1, words: 1 }, who: 'one', maker: 'me-000001', seats: 2, made: 0, born: 0, seq: 0, people: [person('me-000001', 1), person('maya-0001', 2)], notes: [], feels: [], plans: [], dirty: [], up: [], want: [], share: true, show: true, place: true, readAt: 0, asked: 0, ...o })

describe('locking', () => {
  it('opens with the same secret and nothing else', async () => {
    const s = random(16), k = await keyOf(s, 'notes'), x = await lockUp(k, 'a', { say: 'Walden, “live” 森' }, 'room|me|n1')
    expect(await openUp(await keyOf(s, 'notes'), x, 'room|me|n1')).toEqual({ say: 'Walden, “live” 森' })
    await expect(openUp(await keyOf(random(16), 'notes'), x, 'room|me|n1')).rejects.toThrow(); await expect(openUp(await keyOf(s, 'own'), x, 'room|me|n1')).rejects.toThrow()
    // The relay can't hand a note over as somebody else's, or as another note
    await expect(openUp(k, x, 'room|maya|n1')).rejects.toThrow(); await expect(openUp(k, x, 'room|me|n2')).rejects.toThrow()
  })
  it('never makes the same thing twice, and shows nothing of what is inside', async () => {
    const k = await keyOf(random(16), 'notes'), a = await lockUp(k, 'a', 'I went to the woods', 'x'), b = await lockUp(k, 'a', 'I went to the woods', 'x')
    expect(a).not.toBe(b); expect(new TextDecoder().decode(from64(a.slice(2)))).not.toMatch(/woods/); expect(a).toMatch(/^a\.[A-Za-z0-9_-]+$/)
  })
  it('keeps recordings whole', async () => { const k = await keyOf(random(16), 'notes'), d = crypto.getRandomValues(new Uint8Array(65000)); expect(to64(await unlock(k, await lock(k, d, 'v'), 'v'))).toBe(to64(d)) })
  it('has an address that gives nothing away', async () => { const s = random(16), a = await addressOf(s); expect(a).toBe(await addressOf(s)); expect(a).toHaveLength(22); expect(a).not.toBe(s) })
})
describe('invites', () => {
  const s = random(16), mine = { me: random(9), token: random(16), own: random(16) }
  it('can be read from a link or a whole message', () => {
    const l = inviteLink('https://x.test/Storeys/', s); expect(readInvite(l)).toEqual({ secret: s }); expect(readInvite(`Read Walden with me!\n${l}\nSee you there`)).toEqual({ secret: s }); expect(readInvite(` 1${s} `)).toEqual({ secret: s })
    expect(readInvite(deviceLink('https://x.test/', s, mine))).toEqual({ secret: s, mine })
  })
  it('isn’t found where there is none', () => { for (const x of ['', 'hello', 'https://x.test/#join=', `https://x.test/#join=1${s}extra`, `#device=1${s}`]) expect(readInvite(x)).toBeNull() })
})
describe('what stays closed', () => {
  const me = { far: 100, done: false, answered: [] as number[] }
  it('opens once the page was read', () => { expect(sealed(note(), 100, me)).toBe('page'); expect(sealed(note(), 99, me)).toBe(''); expect(sealed(note({ open: 3 }), 500, me)).toBe(''); expect(sealed(note(), 500, { ...me, done: true })).toBe('') })
  it('keeps answers until you gave yours, and last words until the end', () => { expect(sealed(note({ ask: 2 }), 0, me)).toBe('answer'); expect(sealed(note({ ask: 2 }), 0, { ...me, answered: [2] })).toBe(''); expect(sealed(note({ last: true }), 0, me)).toBe('end'); expect(sealed(note({ last: true }), 900, { ...me, done: true })).toBe('') })
  it('opens what’s on the page being read, once', () => { const l = [note({ id: 'aaaaaaaa', start: 90 }), note({ id: 'bbbbbbbb', start: 100 }), note({ id: 'cccccccc', start: 150, open: 1 }), note({ id: 'dddddddd', start: 200 }), note({ id: 'eeeeeeee', start: 120, ask: 0 })]; expect(opens(l, (n) => n.start, { start: 100, end: 200 }).map((n) => n.id)).toEqual(['bbbbbbbb']) })
})
describe('reading side by side', () => {
  it('knows the same line', () => {
    const a = note({ start: 100, end: 200 }); expect(sameLine(a, note({ id: 'x', start: 150, end: 300 }))).toBe(true); expect(sameLine(a, note({ id: 'x', start: 190, end: 300 }))).toBe(false); expect(sameLine(a, note({ id: 'x', start: 110, end: 130 }))).toBe(true); expect(sameLine(a, note({ id: 'x', section: 1, start: 100, end: 200 }))).toBe(false); expect(sameLine(a, note({ id: 'x', start: 100, end: 200, re: 'note-0001' }))).toBe(false)
  })
  it('puts answers after what they answer', () => { const l = [note({ id: 'r2', start: 10, at: 9, re: 'r1' }), note({ id: 'late', start: 50, at: 1 }), note({ id: 'r1', start: 10, at: 5, re: 'top' }), note({ id: 'top', start: 10, at: 2 }), note({ id: 'other', start: 10, at: 7 })]; expect(inOrder(l, (m) => m.start).map((m) => m.id)).toEqual(['top', 'r1', 'r2', 'other', 'late']) })
  it('survives answers that go in a circle', () => { expect(inOrder([note({ id: 'a', re: 'b' }), note({ id: 'b', re: 'a' })], () => 0)).toHaveLength(2) })
  it('asks everyone the same questions, a different one each time', () => { expect(questionNo('room', 3, 12)).toBe(questionNo('room', 3, 12)); expect(new Set(Array.from({ length: 12 }, (_, n) => questionNo('room', n, 12))).size).toBe(12) })
  it('waits for the ones who haven’t answered', () => { const r = room({ notes: [note({ ask: 0 })] }); expect(askNow(r, [])).toMatchObject({ n: 0, mine: false, waiting: [] }); expect(askNow({ ...r, asked: 1 }, [0]).waiting).toHaveLength(1) })
  it('names people', () => { expect(named(['Maya'])).toBe('Maya'); expect(named(['Maya', 'Sam'])).toBe('Maya and Sam'); expect(named(['Maya', 'Sam', 'Jo', 'Al'])).toBe('Maya, Sam and 2 more') })
  it('keeps a colour for someone who left', () => { const r = room({ people: [person('me-000001', 1), person('maya-0001', 2, { left: true }), person('sam-00001', 3)] }); expect(tintOf(r, 'maya-0001')).toBe(TINTS[0]); expect(tintOf(r, 'sam-00001')).toBe(TINTS[1]) })
  it('takes the newest plan', () => { const p = (set: number, label: string) => ({ p: 0.5, label, day: '2027-01-03', set, by: 'x' }); expect(planOf(room({ plans: [p(5, 'new'), p(2, 'old')] }))?.label).toBe('new') })
  it('says when', () => { const now = +new Date(2026, 11, 30, 23, 50); expect(dayText('2026-12-30', now)).toBe('today'); expect(dayText('2026-12-31', now)).toBe('tomorrow'); expect(dayText('2027-01-03', now)).toBe('Sunday'); expect(dayText('2027-01-20', now)).toBe('20 January') })
  it('finds a place again', () => { const s = [100, 0, 50, 200]; for (const at of [0, 99, 100, 149, 150, 349]) expect(placeOf(s, splitPlace(s, at))).toBe(at); expect(splitPlace(s, 9999)).toEqual({ section: 3, start: 199 }) })
})
describe('what arrives from another device', () => {
  const good = { m: { kind: 'voice', section: 1, start: 5, end: 9, at: 7, quote: 'a', before: 'b', after: 'c', text: 'hi', state: 'done', seconds: 3, levels: [0.5, 9] }, o: 0.3, c: [10, 2] }
  it('is read when it’s right', () => { expect(readNote('note-0001', 'maya-0001', good)).toMatchObject({ kind: 'voice', section: 1, start: 5, levels: [0.5, 1], from: { o: 0.3, c: [10, 2] } }) })
  it('is left out when it isn’t', () => { for (const x of [null, {}, { m: null }, { ...good, m: { ...good.m, kind: 'script' } }, { ...good, m: { ...good.m, start: 'x' } }]) expect(readNote('note-0001', 'maya-0001', x)).toBeNull(); expect(readNote('../../etc', 'maya-0001', good)).toBeNull(); expect(readFeel('feel-0001', 'm', { to: 'note-0001', as: 'Rude' })).toBeNull() })
  it('can’t be endless or out of bounds', () => { const n = readNote('note-0001', 'maya-0001', { ...good, m: { ...good.m, text: 'x'.repeat(99999), end: -4 }, o: 7 })!; expect(n.text).toHaveLength(12000); expect(n.end).toBe(6); expect(n.from.o).toBe(1); expect(readHere({ p: -3, f: 'x', r: 'yes', tz: 1e9 }, 5)).toEqual({ p: 0, f: 0, r: false, at: 5, tz: 900 }) })
  it('has names on one plain line', () => { expect(cleanName('  Ma\nya\u202e  R ')).toBe('Ma ya R'); expect(cleanName('x'.repeat(90))).toHaveLength(24); expect(cleanName(7)).toBe('') })
})
it('sentences still work', () => { expect(sentenceAt('One. Two.', 5)).toEqual([5, 9]) })

describe('friends', () => {
  const pal = (id: string, made: number, keys: string[], o: Partial<Room> = {}) => room({ id, made, people: [person('me-000001', 1), person(`p-${id}`, 2, { keys })], ...o })
  const ids = (l: Room[]) => circles(l).map((c) => c.map((r) => r.id).join(' '))
  it('puts every book with the same friend on one street', () => {
    expect(ids([pal('r1', 1, ['maya']), pal('r2', 2, ['sam']), pal('r3', 3, ['maya'])])).toEqual(['r1 r3', 'r2'])
    // Asked for inside another book: that's enough, even before they've joined
    expect(ids([pal('r1', 1, ['maya']), pal('r2', 2, [], { pal: 'r1', people: [person('me-000001', 1)] })])).toEqual(['r1 r2'])
    // The first book is gone, but two others were asked for in it
    expect(ids([pal('r2', 2, [], { pal: 'r1' }), pal('r3', 3, [], { pal: 'r1' })])).toEqual(['r2 r3'])
    // A key that turns up in a third book joins two streets that looked different
    expect(ids([pal('r1', 1, ['a']), pal('r2', 2, ['b']), pal('r3', 3, ['a', 'b'])])).toEqual(['r1 r2 r3'])
  })
  it('never mixes people up', () => {
    expect(ids([pal('r1', 1, []), pal('r2', 2, [])])).toEqual(['r1', 'r2'])
    expect(ids([pal('r1', 1, ['maya']), pal('club', 2, ['maya'], { who: 'few' }), pal('own', 3, [], { who: 'self' })])).toEqual(['r1'])
    // Maya left, and Ben took the free place: it's Ben's book now
    const swap = pal('r2', 2, [], { people: [person('me-000001', 1), person('m', 2, { keys: ['maya'], left: true }), person('b', 3, { keys: ['ben'] })] })
    expect(ids([pal('r1', 1, ['maya']), swap])).toEqual(['r1', 'r2']); expect(mate(swap)?.id).toBe('b')
  })
  it('can be told that two are the same friend', () => expect(ids([pal('r1', 1, ['a']), pal('r2', 2, ['b'], { same: 'r1' }), pal('r3', 3, ['b'])])).toEqual(['r1 r2 r3']))
  it('gives every friend a colour that stays', () => {
    const [a, b, c] = [pal('r1', 1, ['a']), pal('r2', 2, ['b']), pal('r3', 3, ['a'])]; paint(circles([a, b, c])); expect([a, b, c].map((r) => r.tint)).toEqual([0, 1, 0]); expect(tintOf(b, 'p-r2')).toBe(TINTS[1])
    // The first friend is gone: the second keeps theirs, and a new one gets the free colour
    const d = pal('r4', 4, ['d']); paint(circles([b, d])); expect([b.tint, d.tint]).toEqual([1, 0])
    const many = Array.from({ length: 9 }, (_, i) => pal(`m${i}`, i, [`k${i}`])); paint(circles(many)); expect(new Set(many.map((r) => r.tint)).size).toBe(7); expect(many.every((r) => r.tint! >= 0 && r.tint! < 7)).toBe(true)
  })
  it('proves who somebody is, for one room only', async () => {
    const maya = await newSelf(), sig = await vouch(maya, 'room1|maya'); expect(maya.pub).toHaveLength(87)
    expect(await vouched(maya.pub, sig, 'room1|maya')).toBe(true)
    // Eve has seen Maya's key and signature, and can't use them in another book
    expect(await vouched(maya.pub, sig, 'room2|eve')).toBe(false); expect(await vouched((await newSelf()).pub, sig, 'room1|maya')).toBe(false)
    for (const x of [undefined, 5, '', 'x'.repeat(87)]) expect(await vouched(x, x, 'a')).toBe(false)
  })
  it('reads an ask for the next book, and nothing that only looks like one', () => {
    const secret = random(16), id = `next-${random(16)}`, copy = { title: 'Alice', author: 'Lewis Carroll', chars: 100, words: 20 }
    expect(readAsk(id, 'maya-0001', { secret, copy })).toEqual({ id: id.slice(5), by: 'maya-0001', secret, copy })
    // Asked to make it a book club, with a name or without one
    expect(readAsk(id, 'maya-0001', { secret, copy, club: ' Sunday readers ' })!.club).toBe('Sunday readers'); expect(readAsk(id, 'maya-0001', { secret, copy, club: '' })!.club).toBe(''); expect(readAsk(id, 'maya-0001', { secret, copy, club: 5 })!.club).toBeUndefined()
    for (const x of [null, {}, { secret }, { copy }, { secret: 'short', copy }, { secret, copy: { title: 'x' } }]) expect(readAsk(id, 'm', x)).toBeNull()
  })
  it('lights a lamp for each day both of them read', () => {
    const now = +new Date(2026, 11, 30, 23, 50), mine = ['2026-12-24', '2026-12-28', '2026-12-30'], theirs = ['2026-12-23', '2026-12-28', '2026-12-29', '2026-12-30']
    expect(together7(mine, theirs, now, dayKey)).toEqual([false, false, false, false, true, false, true])
    expect(readDays(['2026-12-28', 5, '<b>', '2026-1-3'])).toEqual(['2026-12-28', '2026-1-3']); expect(readDays('x')).toBeUndefined()
  })
  it('keeps ledges apart', () => {
    expect(apart([10, 100], 30)).toEqual([10, 100]); expect(apart([50, 50, 50], 30)).toEqual([50, 80, 110]); expect(apart([90, 95], 30, 100)).toEqual([70, 100]); expect(apart([100, 20, 25], 20)).toEqual([100, 20, 40]); expect(apart([], 10)).toEqual([])
  })
})
describe('book clubs with several books', () => {
  const few = (id: string, made: number, o: Partial<Room> = {}) => room({ id, made, who: 'few', ...o })
  it('keeps the books of one club together, and its first one in front', () => {
    const a = few('hall-a', 5), b = few('hall-b', 2), a2 = few('a-two', 1, { hall: 'hall-a' }), a3 = few('a-three', 9, { hall: 'hall-a' })
    expect(crews([a3, a, room(), b, a2]).map((l) => l.map((r) => r.id))).toEqual([['hall-a', 'a-two', 'a-three'], ['hall-b']])
    // The first book has gone: the others still belong together
    expect(crews([a2, a3]).map((l) => l.map((r) => r.id))).toEqual([['a-two', 'a-three']])
  })
  it('lets everybody decide about their own notes only', () => {
    const mine = [{ id: 'm1' }, { id: 'm2', re: 't1' }], theirs = [{ id: 't1' }, { id: 't2', re: 'm1' }, { id: 't3', re: 'm2' }]
    expect([...goes(mine, theirs, true, true)].sort()).toEqual(['m1', 'm2', 't1', 't2', 't3']); expect([...goes(mine, theirs, false, false)]).toEqual([])
    // An answer never goes without what it answers, however long the thread is
    expect([...goes(mine, theirs, true, false)]).toEqual(['m1']); expect([...goes(mine, theirs, false, true)]).toEqual(['t1'])
    expect([...goes([{ id: 'a', re: 'b' }, { id: 'b', re: 'a' }], [], true, true)]).toEqual(['a', 'b']) // Two that answer each other: it ends, and both come
    expect([...goes([{ id: 'a', re: 'gone' }], [], true, true)]).toEqual(['a'])
  })
  it('finds the book somebody put up, and nothing else', () => {
    const r = 'abcdefghij_klmnop-qrst'; expect(bookAt(bookId(r, 'me-000001'))).toBe(r); expect(bookAt(bookId(r, 'a-b-c'))).toBe(r); for (const x of ['', 'book-', `book-${r}`, `book-short-me`, `next-${r}-me`, `book-${r}!-me`]) expect(bookAt(x)).toBeUndefined()
  })
  it('tells apart who is in the club and who reads this book', () => {
    const r = few('hall', 1, { people: [person('me-000001', 1), person('maya-0001', 2, { moved: true }), person('sam-00001', 3), person('leo-00001', 4, { left: true })] })
    expect(there(r).map((p) => p.id)).toEqual(['maya-0001', 'sam-00001']); expect(here(r).map((p) => p.id)).toEqual(['sam-00001']); expect(here({ ...r, moved: 'y' }).map((p) => p.id)).toEqual(['maya-0001', 'sam-00001'])
  })
  it('has one colour for somebody in every book', () => { const r = few('hall', 1, { people: [person('me-000001', 1), person('maya-0001', 2, { tint: 3 })] }); expect(tintOf(r, 'maya-0001')).toBe(TINTS[3]) })
  it('takes only what makes sense from an ask', () => {
    const secret = random(16), hall = random(16).slice(0, 22), copy = { title: 'Walden', author: 'Thoreau', chars: 9, words: 2 }, id = 'next-12345678', ask = (x: object) => readAsk(id, 'maya-0001', { secret, copy, ...x })!
    expect(ask({ club: 'Us', join: true, hall })).toMatchObject({ club: 'Us', join: true, hall }); expect(ask({ club: 'Us', join: 1, hall: '../x' })).not.toHaveProperty('join'); expect(ask({ club: 'Us', hall: '../x' })).not.toHaveProperty('hall'); expect(ask({ join: true, hall })).not.toHaveProperty('join')
    expect(ask({ bring: false }).bring).toBe(false); expect(ask({ bring: 'yes' })).not.toHaveProperty('bring')
  })
  it('reads a club back from a copy, and never a half-made one', () => {
    const base = { ...few('room-id-0001', 1), secret: random(16), copy: { title: 'Walden', author: 'Thoreau', chars: 9, words: 2 } }, back = goodRoom({ ...base, hall: 'hall-id-0001', draft: true, posted: 5, calls: ['pal-000001', 7, null], bring: false, opened: { 'note-0001': 5, x: 'y' } })!
    expect(back).toMatchObject({ hall: 'hall-id-0001', calls: ['pal-000001'], bring: false, opened: { 'note-0001': 5 } }); expect(back.draft).toBeUndefined(); expect(back.posted).toBeUndefined()
    expect(goodRoom({ ...base, hall: '<b>', calls: 'x', bring: 'no', opened: [] })).toMatchObject({ hall: undefined, calls: [], bring: undefined }); expect(goodRoom({ ...base, id: 5 })).toBeNull()
  })
})
