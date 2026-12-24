import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { asset } from '../../lib/paths'
import { mountGlobe, type GlobeHandle, type GlobeOptions, type MountedGlobe, type PointerMark } from './mount'
import './globe.css'

/** The three colours, written out: inside .ground-paper the site's colour variables are ink. */
const COLORS = { ink: '#0b0b0b', paper: '#f2f0eb', accent: '#ff4a17' }

/** How far ahead of the screen the globe and its picture start loading: one screen above and below. */
const NEAR = '100% 0px'

/** What the list may ask of the globe without re-rendering anything. */
export type GlobeApi = {
  /** Mark a place while a row is pointed at; with `turn` (a row that has the keyboard focus) the globe turns to it too. */
  hover(iso: string | null, turn?: boolean): void
}

type Props = {
  /** The look of the tag on a marked place: mono capitals on the desktop page, the sans face on the phone page. */
  tag: GlobeOptions['tag']
  /** The place that is pressed in the list, or null. The globe turns to it. */
  pressed: string | null
  /** What the pointer marked on the globe: a hover, a tap, a release by Escape. */
  onMark: (mark: PointerMark) => void
  ref?: Ref<GlobeApi>
  className?: string
}

/**
 * The globe of the places I have been to, in a square box that needs a width from its parent.
 *
 * When the box comes near the screen it shows a still picture of the opening view, and the live
 * globe (three.js, src/components/globe/engine.ts) is downloaded and takes the picture's place in
 * one frame, drawn by the same camera. When WebGL is refused or the download fails, the picture
 * stays; nothing here can throw into the page.
 *
 * Pointer: drag turns it, a click or a tap on a place presses it, again or on the sea releases it.
 * Keyboard: none. The canvas takes no focus; the list beside it is the keyboard route.
 * Reduced motion: no sway and no throw, a pressed place jumps into view; dragging still works.
 *
 * Nothing in here re-renders while the globe moves: the engine keeps its own state, and what the
 * page wants (the pressed place, a pointed row, reduced motion) waits in a ref until the engine is there.
 */
export function Globe({ tag, pressed, onMark, ref, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null)
  /** The box has come near the screen once. */
  const [near, setNear] = useState(false)
  const reduced = useReducedMotion()
  const handle = useRef<GlobeHandle | null>(null)
  /** The pressed place as the engine has it, so a tap on the globe is not sent back to it. */
  const known = useRef<string | null>(null)
  const want = useRef({ pressed, reduced, onMark, asked: null as string | null, turn: false })

  useEffect(() => {
    want.current.onMark = onMark
  }, [onMark])

  useEffect(() => {
    want.current.reduced = reduced
    handle.current?.setReducedMotion(reduced)
  }, [reduced])

  useEffect(() => {
    want.current.pressed = pressed
    if (!handle.current || pressed === known.current) return
    known.current = pressed
    handle.current.mark(pressed)
  }, [pressed])

  useImperativeHandle(
    ref,
    () => ({
      hover(iso, turn = false) {
        want.current.asked = iso
        want.current.turn = turn
        handle.current?.hover(iso, turn)
      },
    }),
    [],
  )

  // One effect makes everything and takes everything away again (React runs it twice in development).
  useEffect(() => {
    const root = box.current
    if (!root) return
    let gone = false
    let mounted: MountedGlobe | null = null

    const start = () => {
      mounted = mountGlobe(root, asset('globe/atlas.bin'), { colors: COLORS, tag, reducedMotion: want.current.reduced })
      void mounted.ready.then((live) => {
        if (gone || !live) return // no WebGL, no file, or the page has moved on: the picture stays
        handle.current = live
        live.onPointerMark((mark) => {
          if (mark.source !== 'hover') known.current = mark.iso
          want.current.onMark(mark)
        })
        // Whatever happened in the list while the globe was on its way.
        const now = want.current
        live.setReducedMotion(now.reduced)
        if (now.pressed) {
          known.current = now.pressed
          live.mark(now.pressed)
        }
        if (now.asked) live.hover(now.asked, now.turn)
      })
    }

    const sight = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        sight.disconnect()
        setNear(true)
        start()
      },
      { rootMargin: NEAR },
    )
    sight.observe(root)

    return () => {
      gone = true
      sight.disconnect()
      mounted?.destroy()
      handle.current = null
      known.current = null
    }
  }, [tag])

  return (
    <div ref={box} className={`globe ${className}`} role="img" aria-label="A globe, turned to Europe, with the places from the list filled in.">
      {/* Not loading="lazy": Chrome takes that to mean up to about 2,900 px ahead, which on this page is at once.
          The box keeps its square without the picture, so nothing moves when it comes. */}
      {near && <img className="globe-still" decoding="async" src={asset('globe/still.svg')} alt="" draggable={false} />}
    </div>
  )
}
