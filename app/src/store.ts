// Where everything is kept: the app's own folder on a phone, the browser's database on the web.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'

export interface Store {
  load(): Promise<string | null>
  save(json: string): Promise<void>
  putFile(name: string, data: Blob): Promise<void>
  getFile(name: string): Promise<Blob>
  delFile(name: string): Promise<void>
}
const dir = Directory.Data
const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error)
  r.readAsDataURL(b)
})
async function write(path: string, blob: Blob, directory: Directory) {
  const step = 3 * 1024 * 512
  await Filesystem.writeFile({ path, directory, data: await base64(blob.slice(0, step)), recursive: true })
  for (let i = step; i < blob.size; i += step) await Filesystem.appendFile({ path, directory, data: await base64(blob.slice(i, i + step)) })
}
/** A file made to be shared. The phone clears these away by itself. */
export async function tempFile(path: string, blob: Blob) { await write(path, blob, Directory.Cache); return (await Filesystem.getUri({ path, directory: Directory.Cache })).uri }
/** On Android a shared file has an address without a name, so the phone is asked for it. */
export const shell = registerPlugin<{ name(o: { url: string }): Promise<{ name: string }>; awake(o: { on: boolean }): Promise<void>; edges(): Promise<Edges>; addListener(e: 'edges', f: (x: Edges) => void): Promise<unknown> }>('Shell')
/** How far the clock and the bar at the bottom reach into the screen. */
export interface Edges { top: number; bottom: number }
const nameOf = async (url: string) => (url.startsWith('content:') ? (await shell.name({ url }).catch(() => ({ name: '' }))).name : '')
/** A file another app handed over. */
export async function openedFile(url: string) {
  const b = await (await fetch(Capacitor.convertFileSrc(url))).blob(); if (!b.size) throw new Error('Nothing in ' + url)
  return new File([b], (await nameOf(url)) || decodeURIComponent(url.split('/').pop() ?? ''))
}
const phone: Store = {
  async load() {
    // state.new.json is only left behind if the app stopped between the two steps of a save
    for (const path of ['state.json', 'state.new.json']) try {
      const { data } = await Filesystem.readFile({ path, directory: dir, encoding: Encoding.UTF8 })
      JSON.parse(data as string); return data as string
    } catch { /* try the next one */ }
    return null
  },
  async save(json) {
    await Filesystem.writeFile({ path: 'state.new.json', directory: dir, data: json, encoding: Encoding.UTF8 })
    await Filesystem.rename({ from: 'state.new.json', to: 'state.json', directory: dir, toDirectory: dir })
  },
  putFile: (path, blob) => write(path, blob, dir),
  async getFile(path) {
    const { uri } = await Filesystem.getUri({ path, directory: dir })
    const r = await fetch(Capacitor.convertFileSrc(uri))
    // The phone answers for sound files with no status at all (0), which is not a failure
    const b = await r.blob()
    if ((!r.ok && r.status !== 0) || !b.size) throw new Error('Missing file ' + path)
    return b
  },
  async delFile(path) { await Filesystem.deleteFile(path.startsWith('file:') ? { path } : { path, directory: dir }).catch(() => {}) },
}
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('reader', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
const kv = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const d = await db()
  return new Promise<T>((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(r.result) }; t.onerror = () => { d.close(); no(t.error) } })
}
/** A link to a file on the reader's own computer. Only Chrome, Edge and their relatives give these out. */
export interface Handle { kind: string; name: string; getFile(): Promise<File>; queryPermission(o: { mode: 'read' }): Promise<PermissionState>; requestPermission(o: { mode: 'read' }): Promise<PermissionState> }
/** `ask`: the browser wants the reader's permission first. `gone`: moved, renamed or deleted. `changed`: no longer the same text. */
export class LinkError extends Error { constructor(public why: 'ask' | 'gone' | 'changed', public file: string) { super(`${file}: ${why}`) } }
/** The browser forgets its permission when nothing holds on to the link, so they're held for as long as the page is open. */
const held = new Map<string, Handle>()
const linkOf = async (n: string) => { const h = held.get(n) ?? (await kv<Handle | undefined>('readonly', (s) => s.get('link:' + n))); if (h) held.set(n, h); return h }
export const links = {
  /** Remembers where the file is, and lets go of the copy if there was one. */
  put: async (n: string, h: Handle) => { await kv('readwrite', (s) => { s.delete('file:' + n); return s.put(h, 'link:' + n) }); held.set(n, h) },
  allowed: async (n: string) => { const h = await linkOf(n); return !h || (await h.queryPermission({ mode: 'read' })) === 'granted' },
  /** Has to come straight from a click or a key. */
  ask: async (n: string) => { const h = await linkOf(n); try { return !h || (await h.queryPermission({ mode: 'read' })) === 'granted' || (await h.requestPermission({ mode: 'read' })) === 'granted' } catch { return false } },
}
const web: Store = {
  load: async () => (await kv<string>('readonly', (s) => s.get('state'))) ?? null,
  save: async (j) => { await kv('readwrite', (s) => s.put(j, 'state')) },
  // Kept as plain bytes, because Safari can't keep a Blob in a private window
  putFile: async (n, b) => { const data = await b.arrayBuffer(); await kv('readwrite', (s) => { s.delete('link:' + n); return s.put({ type: b.type, data }, 'file:' + n) }); held.delete(n) },
  getFile: async (n) => {
    const h = await linkOf(n)
    if (h) { if ((await h.queryPermission({ mode: 'read' })) !== 'granted') throw new LinkError('ask', h.name); try { return await h.getFile() } catch { throw new LinkError('gone', h.name) } }
    const b = await kv<Blob | { type: string; data: ArrayBuffer } | undefined>('readonly', (s) => s.get('file:' + n)); if (!b) throw new Error('Missing file ' + n); return b instanceof Blob ? b : new Blob([b.data], { type: b.type })
  },
  // A linked file belongs to the reader, so only the link is forgotten
  delFile: async (n) => { await kv('readwrite', (s) => { s.delete('link:' + n); return s.delete('file:' + n) }); held.delete(n) },
}
/** Inside the iPhone or Android app, with its own folder for files. */
export const isPhone = Capacitor.isNativePlatform()
export const isIOS = Capacitor.getPlatform() === 'ios', isAndroid = Capacitor.getPlatform() === 'android'
/** Inside the Windows app. */
export const isDesk = location.protocol === 'app:'
const about = navigator.userAgent, android = /Android/.test(about)
/** Held and touched, instead of used with a mouse. An iPad's browser says it's a Mac, but a Mac has no touch screen. */
export const TOUCH = isPhone || /Mobi|Android|iPhone|iPad/.test(about) || (/Macintosh/.test(about) && navigator.maxTouchPoints > 1)
/** What to call it when talking to the reader. */
export const DEVICE = !TOUCH ? 'computer' : /iPhone/.test(about) || Math.min(screen.width, screen.height) < 600 ? 'phone' : android ? 'tablet' : 'iPad'
export const TAP = TOUCH ? 'Tap' : 'Click'
/** Where books and notes are kept, as said to the reader. */
export const KEPT = isPhone || isDesk ? `on this ${DEVICE}` : 'in this browser'
/** Whether the website can open a book from where it already is, instead of keeping a copy. */
export const CAN_LINK = !isPhone && !isDesk && !TOUCH && 'showOpenFilePicker' in window
/** An iPhone or iPad, where a website and its copy on the Home Screen keep their books apart. */
export const APPLE = !isPhone && (/iPhone|iPad/.test(about) || (/Macintosh/.test(about) && navigator.maxTouchPoints > 1))
/** Opened from the Home Screen or the Dock, with the whole screen to itself. */
export const HOMESCREEN = !isPhone && !isDesk && (matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true)
/** iOS 26 and later, from the Home Screen: the clock picks black or white by itself, and what's right under it is blurred. */
export const blursTop = () => APPLE && HOMESCREEN && CSS.supports('anchor-name', '--a')
/** Safari, and every browser on an iPhone or iPad, clears a website that hasn't been opened for a week of browsing. One on the Home Screen or in the Dock is left alone, but starts with its own empty library. */
export const FRAGILE = !isPhone && !isDesk && /AppleWebKit/.test(about) && !/Chrome|Chromium|Android/.test(about) && !HOMESCREEN
export const KEEPER = TOUCH ? 'tap Share, then Add to Home Screen' : 'choose File, then Add to Dock'
export const store = isPhone ? phone : web
