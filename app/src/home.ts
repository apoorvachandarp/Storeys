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
