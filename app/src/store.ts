// Where everything is kept: the app's own folder on a phone, the browser's database on the web.
import { Capacitor } from '@capacitor/core'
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
/** A file another app handed over. */
export async function openedFile(url: string) {
  const b = await (await fetch(Capacitor.convertFileSrc(url))).blob(); if (!b.size) throw new Error('Nothing in ' + url)
  return new File([b], decodeURIComponent(url.split('/').pop() ?? ''))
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
const web: Store = {
  load: async () => (await kv<string>('readonly', (s) => s.get('state'))) ?? null,
  save: async (j) => { await kv('readwrite', (s) => s.put(j, 'state')) },
  putFile: async (n, b) => { await kv('readwrite', (s) => s.put(b, 'file:' + n)) },
  getFile: async (n) => { const b = await kv<Blob>('readonly', (s) => s.get('file:' + n)); if (!b) throw new Error('Missing file ' + n); return b },
  delFile: async (n) => { await kv('readwrite', (s) => s.delete('file:' + n)) },
}
export const isPhone = Capacitor.isNativePlatform()
export const store = isPhone ? phone : web
