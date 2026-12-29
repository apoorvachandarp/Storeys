// A book you finished together, as one file to keep: every note with its line, and both voices. It opens in any browser and needs nothing else.
import { S, bookOf, offsetOf, pct } from './app'
import { allNotes, nameOf, roomBy, tintOf } from './together'
import { chapterAt, chapterName, type Moment } from './core'
import type { Room, Theirs } from './circle'
import { hand } from './backup'
import { store } from './store'
import { audioName } from './voice'

export const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const inside = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 24576) s += btoa(String.fromCharCode(...u.subarray(i, i + 24576))); return `data:${/^audio\/[\w.+-]+/.exec(b.type)?.[0] ?? 'audio/mp4'};base64,${s}` }
export async function keepsake(r: Room) {
  const b = bookOf(r.book); if (!b) return
  const names = ['Me', ...r.people.filter((p) => p.id !== r.me).map((p) => p.name)], me = S.set.name || 'Me', day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); names[0] = me
  const asked = [...S.moments.filter((m) => m.room === r.id && m.ask !== undefined), ...r.notes.filter((n) => n.ask !== undefined && S.moments.some((m) => m.room === r.id && m.ask === n.ask))] as Moment[]
  const card = async (m: Moment) => {
    const by = 'by' in m ? (m as Theirs).by : '', room = by ? roomBy(m) ?? r : r; let sound = ''
    if (m.kind === 'voice') try { sound = `<audio controls preload="none" src="${await inside(await store.getFile(audioName(m.id)))}"></audio>` } catch { sound = '<p class="s">The recording isn’t on this device.</p>' }
    return `<div class="n" style="background:${by ? tintOf(room, by).card : '#C9B6FF'}"><b>${safe(by ? nameOf(room, by) : me)}</b>${m.kind === 'mark' ? '<p>Marked this line</p>' : m.text ? `<p>${safe(m.text).replace(/\n/g, '<br>')}</p>` : ''}${sound}<p class="s">${day(m.at)}</p></div>`
  }
  let out = '', line = '', at = -1
  for (const m of allNotes(b.id)) {
    const c = m.last ? -2 : chapterAt(b.chapters, offsetOf(m)); if (c !== at) { at = c; out += `<h2>${c < 0 ? 'Last words' : safe(b.chapters.length > 1 ? chapterName(b.chapters[c]!.label) : b.title)}</h2>`; line = '' }
    const q = m.quote.replace(/\s+/g, ' ').trim(); if (q && q !== line && !m.re) out += `<blockquote>${safe(q)}<span>${pct(b, offsetOf(m))}%</span></blockquote>`; line = q || line; out += await card(m)
  }
  if (asked.length) { out += '<h2>Questions for us</h2>'; for (const n of [...new Set(asked.map((m) => m.ask))]) { const l = asked.filter((m) => m.ask === n); out += `<blockquote>${safe(l[0]!.quote)}</blockquote>`; for (const m of l) out += await card(m) } }
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src data:"><title>${safe(b.title)}, read together</title><style>body{margin:0;background:#FFF1D6;color:#2A2352;font:18px/1.5 Georgia,serif}main{max-width:640px;margin:0 auto;padding:56px 22px 90px}h1{font:800 44px/1.05 system-ui,sans-serif;margin:0 0 10px}h2{font:700 24px/1.2 system-ui,sans-serif;margin:58px 0 18px}blockquote{margin:30px 0 14px;font-size:21px}blockquote span{display:block;font:500 14px/2 system-ui,sans-serif}.n{margin:0 0 12px;padding:16px 18px;border-radius:14px;color:#200E2B;font:500 17px/1.45 system-ui,sans-serif}.n p{margin:6px 0 0}.n .s{font-size:14px}audio{display:block;width:100%;margin-top:12px}</style><main><h1>${safe(b.title)}</h1><p>${b.author ? `${safe(b.author)}. ` : ''}Read by ${safe(names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and '))}${b.finishedAt ? `, finished ${day(b.finishedAt)}` : ''}.</p>${out}</main></html>`
  await hand(`${b.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'A book'}, read together.html`, new Blob([html], { type: 'text/html' }))
}
