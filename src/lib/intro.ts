import { useSyncExternalStore } from 'react'

// The Blade cut itself is in index.html, so it is painted before any of this has loaded.

declare global {
  interface Window {
    /** Only there when the intro plays: first visit, home page, motion allowed. */
    intro?: { open: boolean; ready: () => void }
    /** In index.html. Loads the page again when a file of the site is missing. False when that did not help. */
    healLoad?: () => boolean
  }
}

const PATIENCE = 1500

/** Lets the intro open once the page behind it is painted with its real font and the name picture. */
export async function introReady() {
  if (!window.intro) return
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const name = document.querySelector<HTMLImageElement>('.phone-hero__name')
  await Promise.race([
    Promise.allSettled([document.fonts.load('700 100px "Inter Tight"'), name?.decode()]),
    new Promise((done) => setTimeout(done, PATIENCE)),
  ])
  window.intro.ready()
}

const subscribe = (changed: () => void) => {
  window.addEventListener('intro:open', changed)
  return () => window.removeEventListener('intro:open', changed)
}

/** False while the intro still covers the page. */
export const useIntroOpen = () => useSyncExternalStore(subscribe, () => window.intro?.open ?? true)
