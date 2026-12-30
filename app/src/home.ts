// Putting the website on the Home Screen, where it opens like an app and fills the whole screen.
import { S, set } from './app'
import { APPLE, HOMESCREEN, TOUCH, isDesk, isPhone } from './store'

interface Offer extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: Offer | null = null
if (!isPhone && !isDesk) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer; if (S.ready) set({}) })
  addEventListener('appinstalled', () => { offer = null; set({ sheet: '' }) })
}
/** Whether there's something to offer: the browser can do it itself, or the reader can with a few taps. */
export const canAdd = () => !isPhone && !isDesk && !HOMESCREEN && (!!offer || APPLE)
export const addName = TOUCH ? 'Add to your Home Screen' : 'Install Storeys'
/** Chrome and its relatives ask the reader themselves. An iPhone or iPad can't, so there are steps to follow. */
export async function addHome() { const o = offer; if (!o) return set({ sheet: 'install' }); offer = null; await o.prompt(); set({}) }

const TYPED = 'input:not([type=range],[type=checkbox],[readonly]),textarea'
/** On the Home Screen of an iPhone or iPad, iOS pushes the whole page up for the keyboard, even when what's being typed can be seen where it is. So that's done here instead: the page stays, and only the part around the field moves, no further than it has to. */
export function steady() {
  const show = () => {
    const f = document.activeElement; if (!f?.matches(TYPED)) { if (scrollY > 0) scrollTo(0, 0); return }
    const box = f.closest('.scroll'), a = f.getBoundingClientRect(), b = box?.getBoundingClientRect()
    if (box && b) { const over = a.bottom + 12 - b.bottom, under = b.top + 12 - a.top; if (over > 0) box.scrollTop += over; else if (under > 0) box.scrollTop -= under }
    scrollTo(0, Math.max(0, f.getBoundingClientRect().bottom + scrollY + 12 - (visualViewport?.height ?? innerHeight)))
  }
  addEventListener('mousedown', (e) => { const f = (e.target as Element).closest<HTMLElement>(TYPED); if (f && f !== document.activeElement) { e.preventDefault(); f.focus({ preventScroll: true }) } }, true)
  addEventListener('scroll', show); visualViewport?.addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(show)))
}
