// Draws the Story card. It holds the quote and the street, never your recording or what you said.
import { Share } from '@capacitor/share'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { quoteAt } from '../app'
import type { Book, Span } from '../core'
import { isPhone } from '../store'
import { TIMES } from '../theme'

export async function shareCard(c: HTMLCanvasElement, sky: number, b: Book, pick: Span | null) {
  await Promise.all(['700 40px Gabarito', '600 40px Gabarito'].map((f) => document.fonts.load(f)))
  const g = c.getContext('2d')!, t = TIMES[sky]!, W = 1080, H = 1920, z = W / 326, box = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x, y, w, h) }
  box(0, 0, W, H, t.sky); g.fillStyle = t.sun; g.beginPath(); g.arc(W - 86 * z, H - 168 * z, 60 * z, 0, 7); g.fill()
  ;[[1, 104, 2], [0, 184, 6], [2, 144, 4], [3, 84, 1]].forEach(([col, h, rows], i) => { const x = i * 81.5; box(x * z, H - (h! + 0) * z, 81.6 * z, h! * z, t.b[col!]!); for (let r = 0; r < rows!; r++) for (let q = 0; q < 3; q++) if (H - (h! - 12 - r * 20) * z < H - 66 * z) box((x + 14 + q * 20) * z, H - (h! - 12 - r * 20) * z, 14 * z, 14 * z, i === 1 && r === 4 && q === 1 ? '#FF5470' : i === 1 && r < 2 ? 'rgba(255,255,255,.18)' : '#FFE79A') })
  box(0, H - 52 * z, W, 52 * z, '#200E2B'); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `600 ${15 * z}px Gabarito`
  let by = [b.title, b.author].filter(Boolean).join(', '); while (g.measureText(by).width > W - 48 * z && by.length > 4) by = by.slice(0, -2).trimEnd() + '…'; g.fillText(by, 24 * z, H - 26 * z)
  let q = quoteAt(pick); if (q.length > 320) q = q.slice(0, q.lastIndexOf(' ', 310)).replace(/[,;:]$/, '') + '…'
  g.fillStyle = t.ink; g.textBaseline = 'top'
  for (let s = 38; s >= 17; s--) {
    g.font = `700 ${s * z}px Gabarito`; const lines: string[] = ['']
    for (const w of q.split(' ')) { const l = lines[lines.length - 1]!; if (l && g.measureText(l + ' ' + w).width > W - 48 * z) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w }
    if (lines.length * s * 1.2 > 330 && s > 17) continue
    lines.forEach((l, i) => g.fillText(l, 24 * z, (30 + i * s * 1.2) * z)); break
  }
}
export async function sendCard(c: HTMLCanvasElement, title: string) {
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png'))
  if (isPhone) {
    const data = c.toDataURL('image/png').split(',')[1]!, { uri } = await Filesystem.writeFile({ path: 'story-card.png', directory: Directory.Cache, data })
    await Share.share({ files: [uri] })
  } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${title}.png`; a.click() }
}
