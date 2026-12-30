// A live connection to the relay for one room. It comes back by itself, waiting longer each time so a relay in trouble isn't crowded.
declare const __RELAY__: string, __SITE__: string
/** Where the relay runs, from relay.json. Without an address there is no reading together. */
export const RELAY = __RELAY__
/** The website, where an invite leads whoever gets it. */
export const SITE = __SITE__
const PING = 40000, SLOW = 12000
export interface Ends { /** what to say first, or nothing to stay away */ hi(): object | null; got(m: any): void; up(on: boolean): void; /** the relay said no, and why */ no(why: string): void }
export class Line {
  private ws: WebSocket | null = null; private tries = 0; private again = 0; private beat = 0; private late = 0; private done = false
  up = false
  constructor(private room: string, private ends: Ends) { this.open(); addEventListener('online', this.now) }
  private open = () => {
    clearTimeout(this.again); if (this.done || this.ws) return
    const hi = this.ends.hi(); if (!hi) return
    let ws: WebSocket; try { ws = new WebSocket(`${RELAY.replace(/^http/, 'ws')}/r/${this.room}/ws${'make' in hi ? '?make' : ''}`) } catch { return this.retry() }
    this.ws = ws; this.late = window.setTimeout(() => ws.close(), SLOW)
    ws.onopen = () => ws.send(JSON.stringify(hi))
    ws.onmessage = (e) => {
      if (this.ws !== ws) return; clearTimeout(this.late); if (e.data === 'pong') return
      let m: any; try { m = JSON.parse(e.data) } catch { return }
      if (m.t === 'no') { this.ends.no(String(m.why)); return }
      if (m.t === 'hi') { this.tries = 0; this.up = true; clearInterval(this.beat); this.beat = window.setInterval(this.ping, PING); this.ends.got(m); this.ends.up(true) } else this.ends.got(m)
    }
    ws.onclose = (e) => { if (this.ws !== ws) return; this.ws = null; clearTimeout(this.late); clearInterval(this.beat); if (this.up) { this.up = false; this.ends.up(false) }
      // Open in another window too: that one has the connection now, until this one is looked at again
      if (e.code !== 4001) this.retry() }
  }
  private ping = () => { const ws = this.ws; if (!ws || ws.readyState !== 1) return; ws.send('ping'); clearTimeout(this.late); this.late = window.setTimeout(() => { if (this.ws === ws) { ws.onclose?.(new CloseEvent('close')); ws.close() } }, SLOW) }
  private retry() { if (this.done) return; clearTimeout(this.again); const most = Math.min(60000, 1000 * 2 ** this.tries++); this.again = window.setTimeout(this.open, most / 2 + (Math.random() * most) / 2) }
  /** Tries at once: the internet is back, or the reader is. A connection that slept on a phone may be dead without knowing. */
  now = () => { if (this.done) return; if (this.ws) return this.ping(); this.tries = Math.min(this.tries, 2); clearTimeout(this.again); this.open() }
  send(x: object) { if (!this.up || this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(x)); return true }
  close() { this.done = true; this.up = false; removeEventListener('online', this.now); clearTimeout(this.again); clearTimeout(this.late); clearInterval(this.beat); const ws = this.ws; this.ws = null; if (ws) { ws.onclose = ws.onmessage = null; ws.close() } }
}
/** A request that gives up instead of waiting forever. */
export const ask = (path: string, o: RequestInit = {}, ms = 30000) => fetch(`${RELAY}/r/${path}`, { ...o, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) })
