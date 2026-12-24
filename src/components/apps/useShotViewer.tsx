import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { App, AppShot } from '../../content/apps'
import { asset } from '../../lib/paths'
import { lockScroll } from '../../lib/scroll'
import { leaveShot } from '../../router/router'

// The part of the screenshot viewer that every strip carries: it opens and closes ShotViewer, which is a chunk of
// its own, and makes the picture travel between its place in the strip and the viewer.
//
// A strip marks each picture with data-shot={index}. The picture grows from there and returns there.

const load = () => import('./ShotViewer')
type Viewer = Awaited<ReturnType<typeof load>>['ShotViewer']

/** Fetch the viewer ahead of the press. */
const prefetch = () => void load().catch(() => {})

/** Marks the history entry the viewer adds, so Back closes it. */
type Entry = { shot?: true } | null

/** For this long after opening a press beside the picture does nothing, so a double click does not open and close it. */
const SETTLE = 400

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const inWindow = (el: Element) => {
  const box = el.getBoundingClientRect()
  return box.width > 0 && box.bottom > 0 && box.right > 0 && box.top < window.innerHeight && box.left < window.innerWidth
}

/** A film with sound must not play on under the viewer, which covers the window. In its own small window it is still seen. */
const pauseFilms = () =>
  document.querySelectorAll<HTMLVideoElement>('.film video').forEach((film) => {
    if (document.pictureInPictureElement !== film) film.pause()
  })

/** Scroll a strip sideways to a frame that is not wholly in view. The page itself never moves. */
export function bringIntoStrip(strip: HTMLElement, frame: Element, behavior: ScrollBehavior = 'auto') {
  const outer = strip.getBoundingClientRect()
  const box = frame.getBoundingClientRect()
  const style = getComputedStyle(strip)
  const left = outer.left + (Number.parseFloat(style.scrollPaddingLeft) || 0)
  const right = outer.right - (Number.parseFloat(style.scrollPaddingRight) || 0)
  if (box.left >= left - 1 && box.right <= right + 1) return
  strip.scrollBy({ left: box.left - left, behavior })
}

/** The picture that was open when its strip went away. Turning a phone sideways, to see a wide screenshot larger, swaps
 *  the page for its other layout (onLayout in router.tsx): the strip that takes the place opens it again. */
let cutOff: { file: string; since: number } | null = null

let moving: ViewTransition | null = null

/** One picture in two places: the browser moves it from `from` to the element `update` returns.
 *  Everything it looks like is in shot-viewer.css. Starting a second one ends the first, so a quick Escape works. */
function travel(way: 'open' | 'close', from: Element, update: () => Element | null) {
  const html = document.documentElement
  const mark = (el: Element | null) => {
    document.querySelectorAll('[data-shot-travels]').forEach((old) => old.removeAttribute('data-shot-travels'))
    el?.setAttribute('data-shot-travels', '')
  }
  mark(from)
  html.dataset.shotTravel = way
  const move = document.startViewTransition(() => mark(update()))
  moving = move
  move.ready.catch(() => {}) // Skipped: the page is already as it should be.
  void move.finished.finally(() => {
    if (moving !== move) return
    moving = null
    mark(null)
    delete html.dataset.shotTravel
  })
}

type Opened = {
  /** A new one each time, so opening again while the last one still fades starts afresh. */
  id: number
  Viewer: Viewer
  /** The picture it opened on. */
  first: number
  /** What the strip already shows of each picture: there at once, while the full file loads. */
  previews: (string | undefined)[]
}

/** Opens a strip's screenshots in place. `link(i)` goes on the link around a picture, whose href stays the image
 *  file: a cmd-click, a middle click and a page without JavaScript still open that. `layer` goes anywhere. */
export function useShotViewer(app: App, shots: AppShot[], strip: RefObject<HTMLElement | null>) {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [open, setOpen] = useState(false)
  // True when the picture travels, false for the plain fade.
  const [travels, setTravels] = useState(false)
  const isOpen = useRef(false)
  const at = useRef(0)
  const since = useRef(0)

  const thumb = (i: number) => strip.current?.querySelector<HTMLElement>(`[data-shot="${i}"]`) ?? null
  /** The link of a picture lies around it, or over it where it is a loop. */
  const linkOf = (i: number) => thumb(i)?.closest('a') ?? thumb(i)?.querySelector('a') ?? null
  const picture = () => document.querySelector('.shot-view__item[data-current] .shot-view__picture')
  const canTravel = (el: Element | null): el is Element => el !== null && 'startViewTransition' in document && !calm() && inWindow(el)

  /** `again`: the page changed its layout under an open viewer, whose history entry is still there. */
  async function show(i: number, again = false) {
    let Viewer: Viewer
    try {
      Viewer = (await load()).ShotViewer
    } catch {
      window.location.assign(asset(shots[i].file))
      return
    }
    const from = thumb(i)
    if (isOpen.current || !from) return
    isOpen.current = true
    pauseFilms()
    at.current = i
    since.current = performance.now()
    const previews = shots.map((_, n) => {
      const img = thumb(n)?.closest('figure, li')?.querySelector('img')
      return img?.complete && !img.currentSrc.startsWith('data:') ? img.currentSrc : undefined
    })
    const moves = !again && canTravel(from)
    const update = () => {
      flushSync(() => {
        setOpened({ id: since.current, Viewer, first: i, previews })
        setTravels(moves)
        setOpen(true)
      })
      return picture()
    }
    if (moves) travel('open', from, update)
    else update()
    // The same address again, so the router sees nothing new when Back takes it off.
    if (again) history.replaceState({ ...history.state, shot: true }, '', window.location.href)
    else if (!(history.state as Entry)?.shot) history.pushState({ ...history.state, shot: true }, '', window.location.href)
  }

  function hide(fade = false) {
    if (!isOpen.current) return
    isOpen.current = false
    const from = picture()
    const to = thumb(at.current)
    const moves = !fade && canTravel(from) && canTravel(to)
    const update = () => {
      flushSync(() => {
        setTravels(moves)
        setOpen(false)
      })
      return to
    }
    if (moves) travel('close', from, update)
    else update()
    leaveShot()
  }

  const onPop = useRef<(event: PopStateEvent) => void>(() => {})
  useEffect(() => {
    // A swipe back on an iPhone has already moved the page: no second movement after it.
    onPop.current = (event) => hide(event.hasUAVisualTransition)
  })

  useLayoutEffect(() => {
    if (!open) return
    lockScroll(true)
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const ground = theme?.content
    if (theme) theme.content = '#0a0a0a'
    const pop = (event: PopStateEvent) => onPop.current(event)
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('popstate', pop)
      if (theme && ground && theme.content === '#0a0a0a') theme.content = ground
      lockScroll(false)
    }
  }, [open])

  // Once each, when the strip goes away and when it comes: a strip keeps its app and its screenshots for life.
  /* oxlint-disable react-hooks/exhaustive-deps */
  useLayoutEffect(() => {
    return () => {
      if (isOpen.current) cutOff = { file: shots[at.current].file, since: performance.now() }
      isOpen.current = false
    }
  }, [])
  useEffect(() => {
    const last = cutOff
    if (!last || performance.now() - last.since > 1000) return
    const i = shots.findIndex((shot) => shot.file === last.file)
    if (i < 0) return
    cutOff = null
    void show(i, true)
  }, [])
  /* oxlint-enable react-hooks/exhaustive-deps */

  const link = (i: number) => ({
    'aria-haspopup': 'dialog' as const,
    onPointerEnter: prefetch,
    onTouchStart: prefetch,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      void show(i)
    },
  })

  const layer: ReactNode = opened && (
    <opened.Viewer
      key={opened.id}
      app={app}
      shots={shots}
      first={opened.first}
      previews={opened.previews}
      open={open}
      travels={travels}
      onShow={(i) => {
        // The strip keeps up behind the viewer, so the picture has its place to return to.
        at.current = i
        const frame = thumb(i)?.closest('figure, li')
        if (strip.current && frame) bringIntoStrip(strip.current, frame)
      }}
      onClose={() => hide()}
      onBeside={() => {
        if (performance.now() - since.current > SETTLE) hide()
      }}
      onGone={() => setOpened(null)}
      returnTo={() => linkOf(at.current) ?? linkOf(opened.first)}
    />
  )

  return { link, layer, prefetch }
}
