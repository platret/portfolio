import { useEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react'
import type { App, AppShot } from '../../content/apps'
import { useIsTouch } from '../../hooks/useIsTouch'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { linkLabel, shotSize } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { BrowserFrame } from '../BrowserFrame'
import { PhoneFrame } from './PhoneFrame'
import { ShotVideo } from './ShotVideo'
import { copiesOf, copySet, stripSizes } from './stage'
import { bringIntoStrip, useShotViewer } from './useShotViewer'

type Props = {
  app: App
  /** Screenshots of one family: all phones, or all wide frames. */
  shots: AppShot[]
  /** Shown above the strip when the app has both families: 'Phone', 'Browser', 'Desktop'. */
  label?: string
  /** The first strip on a page loads its first image at once. The others come when they are near. */
  priority?: boolean
  /** The strip sits in a column of the page grid instead of spanning the page. */
  column?: boolean
}

// aria-disabled instead of disabled: a disabled button drops keyboard focus to <body>
// the moment the strip reaches its end. Its colours are dimmed and not the whole button, which would dim the focus ring too.
const BUTTON =
  'inline-flex h-11 w-11 items-center justify-center rounded-full border border-paper/15 text-sm text-paper/70 transition-[color,border-color] duration-[600ms] ease-out-expo hover:border-paper/40 hover:text-paper active:bg-paper/10 aria-disabled:border-paper/5 aria-disabled:text-paper/20 aria-disabled:hover:border-paper/5 aria-disabled:hover:text-paper/20 aria-disabled:active:bg-transparent'

/** On the link around a framed picture: its edge answers the pointer and the press. The picture itself stands still. */
const FRAME =
  '[&>div]:transition-[border-color] [&>div]:duration-[600ms] [&>div]:ease-out-expo hover:[&>div]:border-paper/40 active:[&>div]:border-paper/80 active:[&>div]:duration-0'

/** A transparent pixel. Frames far to the right of the visible part of a strip wait with this
 *  until a sideways scroll brings them near; the box keeps its size from width, height and aspect-ratio. */
const PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// A strip that would overflow by less than one gap and a fifth of a frame is shrunk to fit instead,
// so a nudge of a few pixels never needs arrow buttons.
const FIT_SLACK = 0.2

/** A row of framed screenshots that scrolls sideways natively. Every shot is in the DOM and visible:
 *  no carousel, no slides, no tabs. */
export function ShotStrip({ app, shots, label, priority = false, column = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ overflow: false, start: true, end: false })
  // Frames up to this index get their real image. The first two always do.
  const [reach, setReach] = useState(1)
  const [fitHeight, setFitHeight] = useState<number | null>(null)
  const touch = useIsTouch()
  const reduced = useReducedMotion()
  const viewer = useShotViewer(app, shots, ref)

  const wide = shots[0].frame !== 'phone'
  const alone = wide && shots.length === 1
  // Wide frames share one height from 768 px: the height of the flattest shot at full width.
  const ratio = Math.min(...shots.map((shot) => shotSize(shot).height / shotSize(shot).width))
  const aspects = shots.reduce((sum, shot) => sum + shotSize(shot).width / shotSize(shot).height, 0)
  const widest = Math.max(...shots.map((shot) => shotSize(shot).width / shotSize(shot).height))

  // Arrow buttons only when there is something to scroll to.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth
      const next = { overflow: max > 4, start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 }
      setEdges((prev) => (prev.overflow === next.overflow && prev.start === next.start && prev.end === next.end ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', measure)
    }
  }, [])

  // Wide frames from 768 px: the same sizes index.css computes, worked out here to see whether the
  // strip only just overflows. The natural sizes are used, so shrinking never feeds back into the test.
  useEffect(() => {
    const el = ref.current
    if (!el || !wide || alone) return
    const fit = () => {
      const style = getComputedStyle(el)
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const vw = window.innerWidth / 100
      if (window.innerWidth < 48 * rem) return setFitHeight(null)
      const gap = Number.parseFloat(style.columnGap) || 0
      const available = el.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0)
      const shotWidth = column ? Math.min(44 * rem, 46 * vw) : Math.min(60 * rem, 74 * vw)
      const height = Math.min(shotWidth * ratio, 40 * rem)
      const gaps = gap * (shots.length - 1)
      const overflow = height * aspects + gaps - available
      setFitHeight(overflow > 0 && overflow < gap + FIT_SLACK * height * widest ? Math.floor((available - gaps) / aspects) : null)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [wide, alone, column, ratio, aspects, widest, shots.length])

  // Load a frame's image once a sideways scroll brings it within half a strip of view.
  useEffect(() => {
    const el = ref.current
    if (!el || reach >= shots.length - 1) return
    const observer = new IntersectionObserver(
      (entries) => {
        const near = entries.filter((entry) => entry.isIntersecting).map((entry) => Number((entry.target as HTMLElement).dataset.index))
        if (near.length) setReach((prev) => Math.max(prev, ...near.map((i) => i + 1)))
      },
      { root: el, rootMargin: '0px 50% 0px 0px' },
    )
    el.querySelectorAll('figure').forEach((figure) => observer.observe(figure))
    return () => observer.disconnect()
  }, [reach, shots.length])

  function step(direction: 1 | -1) {
    const el = ref.current
    const frame = el?.querySelector('figure')
    if (!el || !frame) return
    if ((direction === -1 && edges.start) || (direction === 1 && edges.end)) return
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0
    el.scrollBy({ left: direction * (frame.getBoundingClientRect().width + gap), behavior: reduced ? 'auto' : 'smooth' })
  }

  /** Tabbing onto a frame that is only partly in view scrolls the strip to it. Not a press: the frame
   *  would slide away under the pointer. */
  function reveal(event: FocusEvent<HTMLElement>) {
    viewer.prefetch()
    const figure = event.currentTarget.closest('figure')
    if (!ref.current || !figure || !event.currentTarget.matches(':focus-visible')) return
    bringIntoStrip(ref.current, figure, reduced ? 'auto' : 'smooth')
  }

  const buttons = edges.overflow && !touch

  return (
    <div className="relative">
      {/* The label row takes its space from the first render. The buttons arrive once the strip has been
          measured, so they are placed out of flow and never push the page down. A strip in a column
          keeps the row even when it is empty, because nothing above it leaves room for the buttons. */}
      {(label || column) && (
        <div className={`mb-5 min-h-11 items-center ${label ? 'flex' : 'hidden md:flex'}`}>
          {label && <p className="label text-paper/50">{label}</p>}
        </div>
      )}
      {buttons && (
        <div className={`absolute right-0 hidden gap-2 md:flex ${label || column ? 'top-0' : '-top-16'}`}>
          <button type="button" aria-label="Previous screenshot" aria-disabled={edges.start} onClick={() => step(-1)} data-cursor="hover" className={BUTTON}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" aria-label="Next screenshot" aria-disabled={edges.end} onClick={() => step(1)} data-cursor="hover" className={BUTTON}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}

      <div
        ref={ref}
        role="group"
        tabIndex={edges.overflow ? 0 : undefined}
        aria-label={`${app.name} screenshots, ${shots.length} ${shots.length === 1 ? 'image' : 'images'}`}
        data-lenis-prevent-horizontal
        data-cursor="hover"
        className={`strip -outline-offset-2 ${column ? 'strip--column' : ''} ${shots.some((shot) => shot.frame !== 'none') ? 'strip--bars' : ''}`}
        style={{ '--strip-ratio': ratio, ...(fitHeight ? { '--shot-h-fit': `${fitHeight}px` } : {}) } as CSSProperties}
      >
        {shots.map((shot, i) => {
          const { width, height } = shotSize(shot)
          const first = priority && i === 0
          const copies = copiesOf(app, shot, width)
          const image = (
            <img
              data-shot={i}
              sizes={stripSizes(shots.map(shotSize), i, wide, column)}
              srcSet={i <= reach ? copySet(copies, asset) : undefined}
              src={i <= reach ? asset(copies[0].file) : PLACEHOLDER}
              alt={shot.alt}
              width={width}
              height={height}
              loading={first ? 'eager' : 'lazy'}
              decoding={first ? undefined : 'async'}
              fetchPriority={first ? 'high' : undefined}
              className="block h-auto w-full"
              style={{ aspectRatio: `${width} / ${height}` }}
            />
          )

          // The link is named by the prefix inside it and the image's alt text. The link is positioned
          // so the hidden prefix stays inside the strip and cannot widen the page.
          const link = {
            ...viewer.link(i),
            href: asset(shot.file),
            target: '_blank',
            rel: 'noreferrer',
            'data-cursor': 'hover',
            onFocus: reveal,
          }
          const prefix = <span className="sr-only">Open the full-size screenshot: </span>

          return (
            <figure key={shot.file} data-index={i}>
              {shot.frame === 'phone' ? (
                <a {...link} className={`shot--phone relative block rounded-[13.5%/6.2%] -outline-offset-2 ${FRAME}`}>
                  {prefix}
                  <PhoneFrame>{image}</PhoneFrame>
                </a>
              ) : shot.video && !reduced ? (
                // A loop is not inside a link: the pause button lives in it, and a link may not hold a button. A link lies over it instead.
                // With reduced motion it is a still like the others, and opens like them.
                <div className={`shot--wide relative block ${FRAME} ${alone ? 'shot--alone' : ''}`} style={{ '--shot-aspect': width / height } as CSSProperties}>
                  <BrowserFrame domain={shot.domain ?? (app.liveUrl ? linkLabel(app.liveUrl) : undefined)}>
                    <div data-shot={i} className="relative">
                      {/* Over the loop and under its Pause button, so a click opens it like the pictures beside it. */}
                      <a {...link} className="absolute inset-0 z-[1] -outline-offset-2">
                        <span className="sr-only">Open the full-size screenshot: {shot.alt}</span>
                      </a>
                      <ShotVideo shot={{ ...shot, video: shot.video }} width={width} height={height} still={image} poster={copies.at(-1)?.file} described />
                    </div>
                  </BrowserFrame>
                </div>
              ) : (
                <a
                  {...link}
                  className={`shot--wide relative block -outline-offset-2 ${FRAME} ${shot.frame === 'none' ? 'shot--bare' : ''} ${alone ? 'shot--alone' : ''}`}
                  style={{ '--shot-aspect': width / height } as CSSProperties}
                >
                  {prefix}
                  {shot.frame === 'none' ? (
                    <div className="overflow-hidden rounded-[10px] border border-paper/[0.12]">{image}</div>
                  ) : shot.frame === 'desktop' ? (
                    <BrowserFrame title={app.name}>{image}</BrowserFrame>
                  ) : (
                    <BrowserFrame domain={shot.domain ?? (app.liveUrl ? linkLabel(app.liveUrl) : undefined)}>{image}</BrowserFrame>
                  )}
                </a>
              )}
              {shot.caption ? (
                // Zero width, so a caption never widens its frame's column.
                <figcaption className="mt-4 w-0 min-w-full text-xs leading-[1.6] text-paper/65">
                  <span className="block max-w-[60ch] text-pretty">{shot.caption}</span>
                </figcaption>
              ) : (
                <span aria-hidden="true" />
              )}
            </figure>
          )
        })}
      </div>
      {viewer.layer}
    </div>
  )
}
