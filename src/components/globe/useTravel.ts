import { useCallback, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { scroll } from '../../lib/scroll'
import { rowLabel, travelCounts, travelRows, type TravelRow } from '../../content/travel'
import type { GlobeApi } from './Globe'
import type { PointerMark } from './mount'
import { LABEL_POINTS, SYMBOL_PLACES } from './points'

/** The list, home first and then nearest first, with the kilometres from Zurich. Plain data: it needs no WebGL. */
export const ROWS: readonly TravelRow[] = travelRows(LABEL_POINTS)
export const COUNTS = travelCounts()
/** Is this place too small to draw (a town symbol on the globe)? */
export const isSymbol = (iso: string) => SYMBOL_PLACES.includes(iso)

/** Room the marked place needs to be seen, in px: above the middle of the disc for its tag, below it for the phone's bar. */
const CLEAR = { above: 60, below: 72 }

const isoOf = (target: EventTarget) => (target as HTMLElement).closest<HTMLElement>('[data-iso]')?.dataset.iso ?? null

/**
 * The list and the globe, wired both ways. Used by the desktop and the phone section, which draw
 * the rows differently.
 *
 * A row is a real button with aria-pressed: a press marks the place and turns the globe to it, a
 * second press releases it, and so does Escape. Pressing a place on the globe presses its row.
 * A row under the mouse marks its place without turning; a place under the mouse marks its row.
 *
 * Keyboard: the list is one Tab stop (the pressed row, else the row left last). Arrow keys, Home
 * and End move between rows, and the row that has the focus is shown on the globe.
 * `perColumn` is the number of rows in a column when the list stands in columns, so that left and
 * right change column; leave it out for a list that wraps.
 *
 * Where the globe stands above the list (the phone, a narrow window) a row can be a screen below
 * it. A tap or click that marks a place then brings the globe back into view (when the middle of
 * the disc is off screen or behind the header), so the press shows something. Put `map` on the element that holds the globe. The keyboard does not scroll: the
 * focus would be left behind.
 */
export function useTravel(perColumn?: number) {
  const globe = useRef<GlobeApi>(null)
  const map = useRef<HTMLDivElement>(null)
  const [pressed, setPressed] = useState<string | null>(null)
  const [pointed, setPointed] = useState<string | null>(null)
  const [left, setLeft] = useState(ROWS[0].place.iso)
  /** The row the keyboard is on, if its focus ring shows. */
  const focused = useRef<string | null>(null)
  /** Where the mouse was when its click made the page scroll to the globe, until it moves again. */
  const carried = useRef<[number, number] | null>(null)

  const onMark = useCallback((mark: PointerMark) => {
    if (mark.source === 'hover') setPointed(mark.iso)
    else setPressed(mark.iso)
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      setPressed(null)
      // The row keeps the focus, and a row with the focus marks its place. Escape lets go of that
      // too, or nothing would change on the globe; the next row the focus moves to marks again.
      focused.current = null
      globe.current?.hover(null)
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const at = ROWS.findIndex((row) => row.place.iso === isoOf(event.target))
    if (at < 0) return
    const last = ROWS.length - 1
    const across = perColumn ?? 1
    const to = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      ArrowRight: at + across,
      ArrowLeft: at - across,
      Home: 0,
      End: last,
    }[event.key]
    if (to === undefined) return
    event.preventDefault() // the arrows move in the list, not the page
    if (to < 0 || to > last) return
    event.currentTarget.querySelector<HTMLElement>(`[data-iso="${ROWS[to].place.iso}"]`)?.focus()
  }

  const stop = pressed ?? left

  /** Brings the globe into view if the marked place would not be seen. Says whether the page moves. */
  const show = () => {
    const box = map.current?.getBoundingClientRect()
    // Without a live globe there is only the still picture, and nothing gets marked on it:
    // the page stays with the list.
    const disc = map.current?.querySelector('.globe[data-live]')?.getBoundingClientRect()
    if (!box || !disc) return false
    // The place turns to the middle of the disc and its tag stands above it. Both have to be clear
    // of the header at the top (its height is the map's scroll margin, see travel.css) and of the
    // phone's bar at the bottom.
    const header = Number.parseFloat(getComputedStyle(map.current!).scrollMarginTop) || 0
    const middle = disc.top + disc.height / 2
    if (middle > header + CLEAR.above && middle < window.innerHeight - CLEAR.below) return false // the place will turn up where one can see it
    const y = Math.max(0, window.scrollY + box.top - header - Math.max(0, (window.innerHeight - header - box.height) / 2))
    // Lenis is off under reduced motion: then it is a plain jump.
    if (scroll.lenis) scroll.lenis.scrollTo(y, { duration: 0.9, force: true })
    else window.scrollTo(0, y)
    return true
  }

  /** What every row button gets, whatever it looks like. */
  const row = (item: TravelRow) => {
    const iso = item.place.iso
    return {
      type: 'button' as const,
      'data-iso': iso,
      'data-on': pointed === iso ? '' : undefined,
      'aria-pressed': pressed === iso,
      'aria-label': rowLabel(item),
      tabIndex: iso === stop ? 0 : -1,
      onClick: (event: MouseEvent) => {
        // detail is 0 for Enter and Space, 1 or more for a finger or the mouse.
        carried.current = event.detail > 0 && pressed !== iso && show() ? [event.clientX, event.clientY] : null
        setPressed((now) => (now === iso ? null : iso))
      },
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return
        // The page moved under a mouse that did not: the row that arrived under it was not pointed at.
        // (A click reports whole pixels, the pointer fractions of one.)
        if (carried.current && Math.abs(carried.current[0] - event.clientX) < 1 && Math.abs(carried.current[1] - event.clientY) < 1) return
        carried.current = null
        globe.current?.hover(iso)
      },
      onPointerLeave: (event: PointerEvent) => {
        if (event.pointerType === 'mouse') globe.current?.hover(focused.current, focused.current !== null)
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        setLeft(iso)
        // Only a focus that came from the keyboard: after a click the mark must end with the hover.
        if (!event.currentTarget.matches(':focus-visible')) return
        focused.current = iso
        globe.current?.hover(iso, true)
      },
      onBlur: () => {
        if (focused.current !== iso) return
        focused.current = null
        globe.current?.hover(null)
      },
    }
  }

  return { globe, map, pressed, onMark, onKeyDown, row }
}
