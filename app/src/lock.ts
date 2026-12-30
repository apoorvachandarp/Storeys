// Locks what is shared before it leaves the device. The key is made from the secret in the invite, which only ever travels inside the link.
const inn = new TextEncoder(), out = new TextDecoder()
type Bytes = Uint8Array<ArrayBuffer>
export const to64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export const from64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
export const random = (bytes: number) => to64(crypto.getRandomValues(new Uint8Array(bytes)))

const grow = async (secret: string, use: string, bits: number) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: inn.encode('storeys-together-1'), info: inn.encode(use) }, await crypto.subtle.importKey('raw', from64(secret), 'HKDF', false, ['deriveBits']), bits)
/** Where a room is on the relay. The secret can't be worked out from it. */
export const addressOf = async (secret: string) => to64(new Uint8Array(await grow(secret, 'address', 128)))
export const keyOf = async (secret: string, use: 'notes' | 'own') => crypto.subtle.importKey('raw', await grow(secret, use, 256), 'AES-GCM', false, ['encrypt', 'decrypt'])

/** `about` says whose it is and which note. It's not secret, but the lock only opens with the same one, so the relay can't pass a note off as another. */
export async function lock(key: CryptoKey, data: Bytes, about: string): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: inn.encode(about) }, key, data)), all = new Uint8Array(12 + c.length)
  all.set(iv); all.set(c, 12); return all
}
export const unlock = async (key: CryptoKey, data: Bytes, about: string): Promise<Bytes> => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: inn.encode(about) }, key, data.subarray(12)))
/** `a` is for everyone in the room, `b` only for the same reader's other devices. */
export const lockUp = async (key: CryptoKey, to: 'a' | 'b', x: unknown, about: string) => `${to}.${to64(await lock(key, inn.encode(JSON.stringify(x)) as Bytes, about))}`
export const openUp = async (key: CryptoKey, s: string, about: string): Promise<any> => JSON.parse(out.decode(await unlock(key, from64(s.slice(2)), about)))

// ---- being the same person in two books
/** Made once on each device. The secret half never leaves it. */
export interface Self { pub: string; key: string }
const curve = { name: 'ECDSA', namedCurve: 'P-256' }, how = { name: 'ECDSA', hash: 'SHA-256' }
export async function newSelf(): Promise<Self> { const k = await crypto.subtle.generateKey(curve, true, ['sign', 'verify']); return { pub: to64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))), key: to64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey))) } }
/** Signs one's place in a room. It only holds for that room and that reader, so nobody can use it to pass for someone else. */
export const vouch = async (s: Self, about: string) => to64(new Uint8Array(await crypto.subtle.sign(how, await crypto.subtle.importKey('pkcs8', from64(s.key), curve, false, ['sign']), inn.encode(about))))
export async function vouched(pub: unknown, sig: unknown, about: string): Promise<boolean> {
  if (typeof pub !== 'string' || typeof sig !== 'string' || !/^[\w-]{87}$/.test(pub)) return false
  try { return await crypto.subtle.verify(how, await crypto.subtle.importKey('raw', from64(pub), curve, false, ['verify']), from64(sig), inn.encode(about)) } catch { return false }
}

// ---- invites
/** Being the same reader on another device takes more than an invite: who you are, and the key to your private notes. */
export interface Invite { secret: string; mine?: { me: string; token: string; own: string } }
export const inviteLink = (base: string, secret: string) => `${base}#join=1${secret}`
export const deviceLink = (base: string, secret: string, m: NonNullable<Invite['mine']>) => `${base}#device=1${secret}.${m.me}.${m.token}.${m.own}`
/** Finds an invite in whatever was pasted: the link, or a whole message with the link in it. */
export function readInvite(text: string): Invite | null {
  const d = /#device=1([\w-]{22})\.([\w-]{8,40})\.([\w-]{16,64})\.([\w-]{22})(?![\w-])/.exec(text); if (d) return { secret: d[1]!, mine: { me: d[2]!, token: d[3]!, own: d[4]! } }
  const j = /(?:#join=|^\s*)1([\w-]{22})(?![\w-])/.exec(text); return j ? { secret: j[1]! } : null
}
