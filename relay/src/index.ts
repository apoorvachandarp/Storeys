// The relay for reading together: passes locked notes between the people reading one book, and keeps them for whoever is away.
// It never has a key. It sees random names, sizes and times, and nothing else. See docs/design/reading-together.md.
import { DurableObject } from 'cloudflare:workers'

interface Env { ROOMS: DurableObjectNamespace<Room>; ASKS?: RateLimit; MAKES?: RateLimit; ALLOW: string }

/** What one room may hold. A long book with a note on every page stays far below this. */
const MOST = { seats: 8, devices: 6, event: 64_000, here: 1_200, events: 6_000, voice: 5_000_000, voices: 80_000_000 }
const QUIET = 120 * 864e5, PART = 1_000_000, BATCH = 100
const ID = /^[A-Za-z0-9_-]{8,80}$/, LOCKED = /^[ab]\.[A-Za-z0-9_-]+$/

// ---- the front door
const allowed = (origin: string | null, env: Env, list = env.ALLOW.split(',')) => !!origin && (list.includes(origin) || (list.includes('local') && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)))
const cors = (origin: string) => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' })
export default {
  async fetch(q: Request, env: Env): Promise<Response> {
    const u = new URL(q.url), origin = q.headers.get('Origin')
    if (u.pathname === '/') return new Response('The Storeys relay is running.\n')
    if (!allowed(origin, env)) return new Response('Not from here', { status: 403 })
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin!) })
    const m = /^\/r\/([A-Za-z0-9_-]{20,64})(?:\/(ws)|\/v\/([A-Za-z0-9_-]{8,80}))?$/.exec(u.pathname), who = q.headers.get('CF-Connecting-IP') ?? 'local'
    const make = m?.[2] && u.searchParams.has('make')
    // If the counter itself fails, people can still read
    const ok = async (l: RateLimit | undefined) => (l ? (await l.limit({ key: who }).catch(() => ({ success: true }))).success : true)
    if (!(await ok(env.ASKS)) || (make && !(await ok(env.MAKES)))) return new Response('Too often', { status: 429, headers: { ...cors(origin!), 'Retry-After': '60' } })
    if (!m) return new Response('Not here', { status: 404, headers: cors(origin!) })
    const r = await env.ROOMS.get(env.ROOMS.idFromName(m[1]!)).fetch(q)
    if (r.status === 101) return r
    const out = new Response(r.body, r); for (const [k, v] of Object.entries(cors(origin!))) out.headers.set(k, v)
    return out
  },
} satisfies ExportedHandler<Env>

// ---- one room for one book
interface Seat { me: string; dev: string; /** the last place, still locked */ here?: string; hereAt?: number; /** messages in the last ten seconds */ n: number; from: number }
type Ev = { seq: number; id: string; by: string; at: number; data: string | null }
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

export class Room extends DurableObject<Env> {
  private sql = this.ctx.storage.sql
  private ready = false
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Answered without waking the room, so staying connected costs next to nothing
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }
  private exists() { return (this.ready ||= this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'room'").toArray().length > 0) }
  private room() { return this.sql.exec<{ born: number; seats: number; maker: string }>('SELECT born, seats, maker FROM room').one() }
  private people() { return this.sql.exec<{ id: string; proof: string; joined: number; here: string | null; hereAt: number }>('SELECT id, proof, joined, here, hereAt FROM people ORDER BY joined, rowid').toArray() }
  private make(seats: number, maker: string) {
    this.sql.exec(`CREATE TABLE room (born INTEGER, seats INTEGER, maker TEXT);
      CREATE TABLE people (id TEXT PRIMARY KEY, proof TEXT, joined INTEGER, here TEXT, hereAt INTEGER DEFAULT 0);
      CREATE TABLE events (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, by TEXT, at INTEGER, data TEXT);
      CREATE TABLE voices (id TEXT, part INTEGER, by TEXT, size INTEGER, data BLOB, PRIMARY KEY (id, part)) WITHOUT ROWID;`)
    this.sql.exec('INSERT INTO room VALUES (?, ?, ?)', Date.now(), seats, maker); this.ready = true
  }

  async fetch(q: Request): Promise<Response> {
    const u = new URL(q.url), [, , , kind, note] = u.pathname.split('/')
    if (kind === 'ws') {
      if (q.headers.get('Upgrade') !== 'websocket') return new Response('A live connection is needed', { status: 426 })
      const [theirs, ours] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; this.ctx.acceptWebSocket(ours); return new Response(null, { status: 101, webSocket: theirs })
    }
    if (!this.exists()) return json({ gone: true }, 404)
    if (kind === 'v') return this.voice(q, note!)
    // Looking at an invite: who made it and for which book, locked with the key in the invite
    const { seats, maker } = this.room(), all = this.people(), card = this.sql.exec<{ data: string | null }>('SELECT data FROM events WHERE id = ?', `me-${maker}`).toArray()[0]
    return json({ seats, taken: all.length, maker, card: card?.data ?? null })
  }

  /** Recordings go beside the live connection, because they're too big for it. */
  private async voice(q: Request, id: string): Promise<Response> {
    const [me, key] = (q.headers.get('Authorization') ?? '').replace(/^Bearer /, '').split('.'), one = this.people().find((p) => p.id === me)
    if (!one || !key || one.proof !== (await hash(key))) return new Response('Not a reader here', { status: 401 })
    if (q.method === 'GET') {
      const parts = this.sql.exec<{ data: ArrayBuffer }>('SELECT data FROM voices WHERE id = ? ORDER BY part', id).toArray(); if (!parts.length) return new Response('Not here', { status: 404 })
      return new Response(new Blob(parts.map((p) => p.data)), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } })
    }
    if (q.method !== 'PUT') return new Response('No', { status: 405 })
    if (Number(q.headers.get('Content-Length') ?? 0) > MOST.voice) return new Response('Too long', { status: 413 })
    const data = await q.arrayBuffer(); if (!data.byteLength || data.byteLength > MOST.voice) return new Response('Too long', { status: 413 })
    const had = this.sql.exec<{ by: string }>('SELECT by FROM voices WHERE id = ? LIMIT 1', id).toArray()[0]; if (had && had.by !== me) return new Response('Not yours', { status: 403 })
    const held = this.sql.exec<{ n: number }>('SELECT COALESCE(SUM(size), 0) AS n FROM voices WHERE id <> ?', id).one().n; if (held + data.byteLength > MOST.voices) return new Response('Full', { status: 507 })
    this.sql.exec('DELETE FROM voices WHERE id = ?', id)
    for (let i = 0; i * PART < data.byteLength; i++) { const d = data.slice(i * PART, (i + 1) * PART); this.sql.exec('INSERT INTO voices VALUES (?, ?, ?, ?, ?)', id, i, me, d.byteLength, d) }
    return json({ ok: true })
  }

  // ---- the live connection. The room sleeps between messages, so what it knows about a connection travels with it.
  private seat = (ws: WebSocket) => ws.deserializeAttachment() as Seat | null
  private tell(x: unknown, but?: WebSocket) { const t = JSON.stringify(x); for (const ws of this.ctx.getWebSockets()) if (ws !== but && this.seat(ws)?.me) try { ws.send(t) } catch { /* going away */ } }
  private on(me: string, but?: WebSocket) { return this.ctx.getWebSockets().some((w) => w !== but && w.readyState === 1 && this.seat(w)?.me === me) }
  private no(ws: WebSocket, why: string) { try { ws.send(JSON.stringify({ t: 'no', why })) } catch { /* gone */ } ws.close(4000, why) }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MOST.event + 400) return this.no(ws, 'big')
    let m: any; try { m = JSON.parse(raw) } catch { return this.no(ws, 'odd') }
    if (!m || typeof m !== 'object') return this.no(ws, 'odd')
    const s = this.seat(ws); if (!s) return m.t === 'hi' ? this.hi(ws, m) : this.no(ws, 'odd')
    const now = Date.now(); if (now - s.from > 10_000) { s.from = now; s.n = 0 } if (++s.n > 150) return this.no(ws, 'often')
    ws.serializeAttachment(s)
    if (!this.exists()) return this.no(ws, 'gone')
    if (m.t === 'here') {
      if (typeof m.d !== 'string' || m.d.length > MOST.here) return
      // Kept with the connection, and only written down when it closes
      s.here = m.d; s.hereAt = now; ws.serializeAttachment(s); return this.tell({ t: 'here', by: s.me, at: now, d: m.d }, ws)
    }
    if (m.t === 'put') {
      if (!ID.test(m.id) || typeof m.d !== 'string' || !LOCKED.test(m.d) || m.d.length > MOST.event) return ws.send(JSON.stringify({ t: 'bad', id: m.id, why: 'odd' }))
      return this.put(ws, s, m.id, m.d)
    }
    if (m.t === 'drop' && ID.test(m.id)) return this.put(ws, s, m.id, null)
    if (m.t === 'more') return this.send(ws, Number(m.since) || 0)
    if (m.t === 'free') return this.free(ws, s, String(m.id))
    if (m.t === 'bye') return this.bye(ws, s, m.take === true)
  }
  private put(ws: WebSocket, s: Seat, id: string, data: string | null) {
    const had = this.sql.exec<{ by: string; data: string | null }>('SELECT by, data FROM events WHERE id = ?', id).toArray()[0]
    if (had && had.by !== s.me) return ws.send(JSON.stringify({ t: 'bad', id, why: 'theirs' }))
    if (!had && this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM events').one().n >= MOST.events) return ws.send(JSON.stringify({ t: 'bad', id, why: 'full' }))
    const at = Date.now()
    // Sent twice because the answer got lost: the same again changes nothing. A change gets a new number, so everyone who was away sees it.
    if (had && had.data === data) { const { seq } = this.sql.exec<{ seq: number }>('SELECT seq FROM events WHERE id = ?', id).one(); return ws.send(JSON.stringify({ t: 'ok', id, seq })) }
    const seq = this.ctx.storage.transactionSync(() => { if (had) this.sql.exec('DELETE FROM events WHERE id = ?', id); if (data === null) this.sql.exec('DELETE FROM voices WHERE id = ?', id); return this.sql.exec<{ seq: number }>('INSERT INTO events (id, by, at, data) VALUES (?, ?, ?, ?) RETURNING seq', id, s.me, at, data).one().seq })
    ws.send(JSON.stringify({ t: 'ok', id, seq })); this.tell({ t: 'ev', evs: [{ seq, id, by: s.me, at, data }] }, ws)
  }
  private send(ws: WebSocket, since: number, extra: object = {}, t = 'ev') {
    const evs = this.sql.exec<Ev>('SELECT seq, id, by, at, data FROM events WHERE seq > ? ORDER BY seq LIMIT ?', since, BATCH).toArray()
    ws.send(JSON.stringify({ t, ...extra, evs, more: evs.length === BATCH }))
  }
  private async hi(ws: WebSocket, m: any) {
    if (!ID.test(m.me) || !ID.test(m.key) || !ID.test(m.dev)) return this.no(ws, 'odd')
    const proof = await hash(m.key), now = Date.now()
    // Nothing waits below here, so two people can't take the last seat at once
    if (!this.exists()) { const n = Math.round(Number(m.make)); if (!(n >= 1 && n <= MOST.seats)) return this.no(ws, 'gone'); this.make(n, m.me) }
    const all = this.people(), one = all.find((p) => p.id === m.me), { seats, born, maker } = this.room()
    if (one && one.proof !== proof) return this.no(ws, 'wrong')
    if (!one) { if (all.length >= seats) return this.no(ws, 'full'); this.sql.exec('INSERT INTO people (id, proof, joined) VALUES (?, ?, ?)', m.me, proof, now) }
    // The same device once: an old connection that hasn't noticed it's dead makes way
    const mine = this.ctx.getWebSockets().filter((w) => w !== ws && this.seat(w)?.me === m.me)
    for (const w of mine) if (this.seat(w)!.dev === m.dev) w.close(4001, 'again')
    if (mine.length > MOST.devices) return this.no(ws, 'devices')
    ws.serializeAttachment({ me: m.me, dev: m.dev, n: 0, from: now } satisfies Seat)
    const alarm = await this.ctx.storage.getAlarm(); if (!alarm || alarm - now < QUIET * 0.75) await this.ctx.storage.setAlarm(now + QUIET)
    this.send(ws, born === m.born ? Number(m.since) || 0 : 0, { now: Date.now(), born, seats, maker, people: this.who() }, 'hi')
    this.tell({ t: 'who', seats, maker, people: this.who() }, ws)
  }
  private who(but?: WebSocket) {
    const live = new Map<string, Seat>(); for (const w of this.ctx.getWebSockets()) { const s = this.seat(w); if (w !== but && s?.here && (s.hereAt ?? 0) > (live.get(s.me)?.hereAt ?? 0)) live.set(s.me, s) }
    return this.people().map((p) => { const l = live.get(p.id); return { id: p.id, joined: p.joined, on: this.on(p.id, but), ...((l?.hereAt ?? 0) >= p.hereAt && l ? { here: l.here, at: l.hereAt } : p.here ? { here: p.here, at: p.hereAt } : {}) } })
  }
  /** Gives a seat back, so an invite works again. Anyone can free their own, and the one who started can free any. */
  private free(ws: WebSocket, s: Seat, id: string) {
    if (id !== s.me && this.room().maker !== s.me) return
    this.sql.exec('DELETE FROM people WHERE id = ?', id); for (const w of this.ctx.getWebSockets()) if (this.seat(w)?.me === id && w !== ws) this.no(w, 'out')
    this.tell({ t: 'who', seats: this.room().seats, maker: this.room().maker, people: this.who() })
  }
  private async bye(ws: WebSocket, s: Seat, take: boolean) {
    if (take) for (const e of this.sql.exec<{ id: string }>('SELECT id FROM events WHERE by = ? AND data IS NOT NULL', s.me).toArray()) this.put(ws, s, e.id, null)
    this.sql.exec('DELETE FROM people WHERE id = ?', s.me)
    const left = this.people(); ws.send(JSON.stringify({ t: 'bye' }))
    for (const w of this.ctx.getWebSockets()) if (this.seat(w)?.me === s.me) { w.serializeAttachment(null); if (w === ws) w.close(1000, 'bye'); else this.no(w, 'out') }
    if (!left.length) return this.wipe()
    if (this.room().maker === s.me) this.sql.exec('UPDATE room SET maker = ?', left[0]!.id)
    this.tell({ t: 'who', left: s.me, seats: this.room().seats, maker: this.room().maker, people: this.who() })
  }
  private async wipe() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.ready = false }
  /** Nobody has opened this book here for four months. Every reader still has their own copy, and can bring it back. */
  async alarm() { if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + QUIET); else await this.wipe() }

  async webSocketClose(ws: WebSocket) {
    const s = this.seat(ws); if (!s || !this.exists()) return
    if (s.here) this.sql.exec('UPDATE people SET here = ?, hereAt = ? WHERE id = ? AND hereAt < ?', s.here, s.hereAt, s.me, s.hereAt)
    this.tell({ t: 'who', seats: this.room().seats, maker: this.room().maker, people: this.who(ws) }, ws)
  }
  async webSocketError(ws: WebSocket) { await this.webSocketClose(ws) }
}
