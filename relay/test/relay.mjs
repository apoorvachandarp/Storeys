// Talks to a relay the way the app does. Start one with `npm run dev` first, or give an address: node test/relay.mjs http://localhost:8799
import { randomBytes } from 'node:crypto'
const base = process.argv[2] ?? 'http://localhost:8799', origin = process.argv[3] ?? 'http://localhost:5199', nap = (ms) => new Promise((o) => setTimeout(o, ms)); let bad = 0
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x) }, id = (n = 12) => randomBytes(n).toString('base64url'), lock = (s) => 'a.' + Buffer.from(s).toString('base64url')
const get = (p, o = {}) => fetch(base + p, { ...o, headers: { Origin: origin, ...o.headers } })
async function join(room, me, key, { make, since = 0, born, dev = id(8), from = origin } = {}) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/r/${room}/ws${make ? '?make' : ''}`, { headers: { Origin: from } }), got = [], c = { ws, got, dev, shut: '' }
  ws.onmessage = (e) => got.push(e.data === 'pong' ? { t: 'pong' } : JSON.parse(e.data)); ws.onclose = (e) => { c.shut ||= `${e.code} ${e.reason}` }; ws.onerror = () => { c.shut ||= 'error' }
  c.send = (x) => ws.send(typeof x === 'string' ? x : JSON.stringify(x)); c.next = async (f, ms = 2500) => { const t = Date.now(); while (Date.now() - t < ms) { const i = got.findIndex(f); if (i >= 0) return got.splice(i, 1)[0]; await nap(8) } return null }
  await new Promise((o) => { ws.onopen = o; setTimeout(o, 3000) }); if (ws.readyState === 1) c.send({ t: 'hi', v: 1, me, key, dev, since, born, make }); return c
}
const room = id(16), A = [id(8), id(16)], B = [id(8), id(16)], C = [id(8), id(16)]
ok('nothing there before it’s made', (await get(`/r/${room}`)).status === 404)
ok('a room can’t be joined before it’s made', (await (await join(room, ...B)).next((m) => m.t === 'no'))?.why === 'gone')
const a = await join(room, ...A, { make: 2 }), hi = await a.next((m) => m.t === 'hi'); ok('making a room', hi?.seats === 2 && hi.people.length === 1 && hi.maker === A[0], JSON.stringify(hi))
a.send({ t: 'put', id: `me-${A[0]}`, d: lock('card') }); ok('a note is taken', (await a.next((m) => m.t === 'ok'))?.seq === 1)
const look = await (await get(`/r/${room}`)).json(); ok('an invite shows who made it, still locked', look.card === lock('card') && look.taken === 1 && look.seats === 2 && !JSON.stringify(look).includes(A[1]), JSON.stringify(look))
const b = await join(room, ...B), hb = await b.next((m) => m.t === 'hi'); ok('the second person joins and gets what was there', hb?.evs.length === 1 && hb.people.length === 2)
ok('the first one hears about it', (await a.next((m) => m.t === 'who'))?.people.length === 2)
const t0 = performance.now(); a.send({ t: 'here', d: lock('page 7') }); const h = await b.next((m) => m.t === 'here'); ok(`a turned page arrives at once (${(performance.now() - t0).toFixed(0)} ms)`, h?.d === lock('page 7') && h.by === A[0])
const n1 = `note-${id(8)}`; a.send({ t: 'put', id: n1, d: lock('one') }); ok('a note arrives at once', (await b.next((m) => m.t === 'ev'))?.evs[0].data === lock('one')); await a.next((m) => m.t === 'ok')
a.send({ t: 'put', id: n1, d: lock('one') }); ok('sent twice, it’s still one note', (await a.next((m) => m.t === 'ok'))?.seq === 2 && !(await b.next((m) => m.t === 'ev', 250)))
a.send({ t: 'put', id: n1, d: lock('one, better') }); const e2 = await b.next((m) => m.t === 'ev'); ok('a change arrives with a new number', e2?.evs[0].seq === 3 && e2.evs[0].data === lock('one, better'))
b.send({ t: 'put', id: n1, d: lock('hacked') }); ok('nobody can change someone else’s note', (await b.next((m) => m.t === 'bad'))?.why === 'theirs'); b.send({ t: 'drop', id: n1 }); ok('or delete it', (await b.next((m) => m.t === 'bad'))?.why === 'theirs')
b.send({ t: 'put', id: 'plain-text-1', d: 'hello there' }); ok('unlocked words are refused', (await b.next((m) => m.t === 'bad'))?.why === 'odd')
const c = await join(room, ...C); ok('the invite is closed once both are there', (await c.next((m) => m.t === 'no'))?.why === 'full'); await nap(60); ok('and the door shuts', /4000/.test(c.shut), c.shut)
ok('a wrong key is refused', (await (await join(room, A[0], id(16))).next((m) => m.t === 'no'))?.why === 'wrong')
// recordings
const sound = randomBytes(2_600_000), auth = (p) => ({ Authorization: `Bearer ${p.join('.')}` }), v1 = `note-${id(8)}`
ok('a recording goes up', (await get(`/r/${room}/v/${v1}`, { method: 'PUT', body: sound, headers: auth(A) })).ok); const back = await get(`/r/${room}/v/${v1}`, { headers: auth(B) }); ok('and comes back whole', Buffer.from(await back.arrayBuffer()).equals(sound))
ok('not without a key', (await get(`/r/${room}/v/${v1}`)).status === 401 && (await get(`/r/${room}/v/${v1}`, { headers: auth(C) })).status === 401); ok('not over someone else’s', (await get(`/r/${room}/v/${v1}`, { method: 'PUT', body: sound, headers: auth(B) })).status === 403)
ok('not too long', (await get(`/r/${room}/v/${id(8)}xx`, { method: 'PUT', body: randomBytes(5_100_000), headers: auth(A) })).status === 413)
a.send({ t: 'put', id: v1, d: lock('spoken') }); await b.next((m) => m.t === 'ev'); a.send({ t: 'drop', id: v1 }); ok('taking a note back removes it for the other', (await b.next((m) => m.t === 'ev'))?.evs[0].data === null); await nap(50); ok('with its recording', (await get(`/r/${room}/v/${v1}`, { headers: auth(B) })).status === 404)
// away and back
b.ws.close(); await nap(250); ok('someone closing the app is noticed', (await a.next((m) => m.t === 'who'))?.people.some((p) => p.id === B[0] && !p.on)); a.got.length = 0
for (let i = 0; i < 130; i++) a.send({ t: 'put', id: `many-${String(i).padStart(4, '0')}`, d: lock(`n${i}`) }); await nap(900)
const b2 = await join(room, ...B, { since: 3, born: hi.born, dev: b.dev }), h2 = await b2.next((m) => m.t === 'hi'); ok('coming back brings only what’s new, in parts', h2?.evs.length === 100 && h2.more && h2.evs[0].seq > 3); b2.send({ t: 'more', since: h2.evs.at(-1).seq }); const rest = await b2.next((m) => m.t === 'ev'); ok('until there’s no more', !rest?.more && rest.evs.length === 31, `${rest?.evs.length}`)
ok('the last place is remembered', h2.people.find((p) => p.id === A[0])?.here === lock('page 7'))
a.ws.close(); await nap(200); const b3 = await join(room, ...B, { since: 999, born: hi.born, dev: b.dev }), h3 = await b3.next((m) => m.t === 'hi'); ok('also after they left', h3?.people.find((p) => p.id === A[0])?.here === lock('page 7') && !h3.people.find((p) => p.id === A[0]).on); await nap(60); ok('the same device once: the old connection goes', /4001/.test(b2.shut), b2.shut)
const again = await join(room, ...B, { since: 999, born: 12, dev: b.dev }), ha = await again.next((m) => m.t === 'hi'); ok('a room that was made anew sends everything', ha?.evs[0].seq === 1)
again.send('ping'); ok('staying connected', !!(await again.next((m) => m.t === 'pong')))
// leaving
const a2 = await join(room, ...A, { since: 999, born: hi.born }); await a2.next((m) => m.t === 'hi'); a2.send({ t: 'free', id: B[0] }); ok('freeing a seat', (await a2.next((m) => m.t === 'who' && m.people.length === 1))); await nap(60); ok('ends that connection', /4000 out/.test(again.shut), again.shut)
const c2 = await join(room, ...C); ok('and the invite works again', !!(await c2.next((m) => m.t === 'hi'))); c2.send({ t: 'put', id: 'mine-of-c-1', d: lock('c') }); await c2.next((m) => m.t === 'ok'); a2.got.length = 0; c2.send({ t: 'bye', take: true })
ok('leaving takes your notes back', (await a2.next((m) => m.t === 'ev' && m.evs[0].id === 'mine-of-c-1'))?.evs[0].data === null); ok('and says so', (await a2.next((m) => m.t === 'who'))?.left === C[0]); a2.send({ t: 'bye' }); await a2.next((m) => m.t === 'bye'); await nap(200); ok('when the last one leaves, nothing stays', (await get(`/r/${room}`)).status === 404)
// strangers
ok('other websites are refused', (await fetch(`${base}/r/${room}`, { headers: { Origin: 'https://example.com' } })).status === 403 && (await fetch(`${base}/r/${room}`)).status === 403)
const g = await join(id(16), ...A, { make: 2 }); await g.next((m) => m.t === 'hi'); g.send('not json'); ok('nonsense ends the connection', (await g.next((m) => m.t === 'no'))?.why === 'odd'); const f = await join(id(16), ...A, { make: 9 }); ok('no crowds', (await f.next((m) => m.t === 'no'))?.why === 'gone')
const fl = await join(id(16), ...A, { make: 2 }); await fl.next((m) => m.t === 'hi'); for (let i = 0; i < 200; i++) if (fl.ws.readyState === 1) fl.send({ t: 'here', d: lock('x') }); ok('nor floods', (await fl.next((m) => m.t === 'no'))?.why === 'often')
console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0)
