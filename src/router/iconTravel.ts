import { flushSync } from 'react-dom'
import { PHONE } from '../hooks/useIsTouch'

// Opening an app carries its icon from where it was pressed to the head of the app's page, and Back
// carries it home. The browser does the moving (View Transitions, styled in app-icon.css): it lifts
// out the one element that has a name, and the page below changes exactly as it does without it.
// A name lives only as long as its trip, and there is never more than one trip.

/** Where an icon that can travel stands: in the head of its app's page, or in one of the lists that open it. */
export type IconPlace = 'head' | 'card' | 'dock' | 'row'

const NAME = 'app-icon'

type Trip = { named: HTMLElement[]; transition?: ViewTransition }

let trip: Trip | null = null
let landing = false
/** Where each app was last opened from: with its icon in the dock and on a card, Back goes to the right one. */
const openedFrom = new Map<string, string | undefined>()

const phone = window.matchMedia(PHONE)
const still = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Below the header and at least half above the foot of the screen, so an icon never crosses the header. */
function onScreen(el: Element) {
  const box = el.getBoundingClientRect()
  const top = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0
  return box.width > 0 && box.top >= top && box.top + box.height / 2 <= window.innerHeight
}

const iconsOf = (root: Element | null | undefined, slug: string) =>
  Array.from(root?.querySelectorAll<HTMLElement>('.app-icon[data-place]') ?? []).filter((el) => el.dataset.app === slug)

/** The icon next to the link that was pressed, when it can be seen. */
export function pressedIcon(link: Element | undefined, slug: string): HTMLElement | undefined {
  const icon = iconsOf(link?.closest('li'), slug).find(onScreen)
  if (icon) openedFrom.set(slug, icon.dataset.place)
  return icon
}

/** The app's icon on the page as it is now: in the head, or in a list, where the place it was opened from comes first. */
export function standingIcon(slug: string, inHead: boolean): HTMLElement | undefined {
  const seen = iconsOf(document.getElementById('main'), slug).filter((el) => (el.dataset.place === 'head') === inHead && onScreen(el))
  return seen.find((el) => el.dataset.place === openedFrom.get(slug)) ?? seen[0]
}

function lift(on: Trip, el: HTMLElement) {
  el.style.setProperty('view-transition-name', NAME)
  on.named.push(el)
}

/** Take the names off again. A trip gives back only what it named itself, and only once. */
function release(on: Trip) {
  for (const el of on.named.splice(0)) el.style.removeProperty('view-transition-name')
}

/** Change the page with `commit`, and let `icon` travel to the same app's icon on the new page.
 *  Without an icon to carry, on phones, with reduced motion or in a browser that cannot do it,
 *  this is a plain commit(). `current` says whether this is still the newest navigation. */
export function changePage(commit: () => void, icon?: HTMLElement, current: () => boolean = () => true): Promise<void> | undefined {
  // A page change ends the trip before it, wherever that one is.
  if (trip) {
    release(trip)
    trip.transition?.skipTransition()
    trip = null
  }

  const slug = icon?.dataset.app
  if (!icon || !slug || phone.matches || still.matches || !('startViewTransition' in document)) {
    commit()
    return
  }

  const mine: Trip = { named: [] }
  const toHead = icon.dataset.place !== 'head'
  let target: HTMLElement | undefined
  trip = mine
  lift(mine, icon)

  // The browser takes its picture of the icon on the next frame and then calls back. Until then the
  // old page stands, as it does while a chunk loads, and a newer navigation can still take over.
  const transition = document.startViewTransition(() => {
    release(mine)
    if (!current()) {
      transition.skipTransition()
      return
    }
    landing = true
    try {
      flushSync(commit)
    } finally {
      landing = false
    }
    target = standingIcon(slug, toHead)
    if (target) lift(mine, target)
    else transition.skipTransition()
  })
  mine.transition = transition

  // It lies above the header. When the visitor scrolls its place away under it, the trip is over.
  const watch = () => {
    if (target && !onScreen(target)) transition.skipTransition()
  }
  window.addEventListener('scroll', watch, { passive: true })

  const end = () => {
    window.removeEventListener('scroll', watch)
    release(mine)
    if (trip === mine) trip = null
  }
  transition.finished.then(end, end)
  // A trip that is cut short rejects here. The page has changed all the same.
  transition.ready.catch(() => {})
  return transition.updateCallbackDone
}

/** True while a page renders that an icon is travelling to: its own icon is then simply there. */
export const iconIsLanding = () => landing
