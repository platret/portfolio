import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import type { App, AppShot } from '../../content/apps'
import { useIsMobile } from '../../hooks/useIsTouch'
import { shotSize } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { ShotVideo } from './ShotVideo'
import { copiesOf } from './stage'
import './shot-viewer.css'

type Props = {
  app: App
  shots: AppShot[]
  first: number
  previews: (string | undefined)[]
  open: boolean
  /** The picture travels to and from the strip. Otherwise the whole viewer fades. */
  travels: boolean
  onShow: (i: number) => void
  onClose: () => void
  /** A press on the ground beside the picture. */
  onBeside: () => void
  /** Closed, and any fade is over. */
  onGone: () => void
  /** Where the keyboard goes after closing. */
  returnTo: () => HTMLElement | null
}

/** The screenshots of one strip, one at a time and as large as the window allows, on plain ink.
 *  They stand in a row that scrolls sideways natively, so a swipe is the browser's own; the arrows and the arrow
 *  keys change the picture at once. Opened and closed by useShotViewer. */
export function ShotViewer({ app, shots, first, previews, open, travels, onShow, onClose, onBeside, onGone, returnTo }: Props) {
  const phone = useIsMobile()
  const popup = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement | null>(null)
  const current = useRef(first)
  const [at, setAt] = useState(first)
  // Pictures from here to here have their full file: the one on screen, its neighbours and all seen before.
  const [near, setNear] = useState([first - 1, first + 1])
  // The live line speaks once the picture changes. Before that the picture's own text says it all, and would be read twice.
  const [moved, setMoved] = useState(false)
  const last = shots.length - 1
  const caption = shots[at].caption

  // Before the first paint, and before the browser takes the picture it lets travel. Once: a second time, in the
  // middle of a swipe, would pull the row from under the finger.
  const place = useCallback((el: HTMLDivElement | null) => {
    row.current = el
    if (el) el.scrollLeft = current.current * el.clientWidth
  }, [])

  function note(i: number) {
    if (i === current.current) return
    // The Pause button of a loop goes away with its picture. The focus must not fall out of the viewer with it.
    if (row.current?.querySelector(':focus')) popup.current?.focus({ preventScroll: true })
    current.current = i
    setAt(i)
    setMoved(true)
    setNear(([from, to]) => [Math.min(from, i - 1), Math.max(to, i + 1)])
    onShow(i)
  }

  function go(i: number) {
    const el = row.current
    const next = Math.max(0, Math.min(last, i))
    if (!el || next === current.current) return
    note(next)
    el.scrollLeft = next * el.clientWidth
  }

  // Keeps the same picture on screen when the window changes size.
  useEffect(() => {
    const el = row.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      el.scrollLeft = current.current * el.clientWidth
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // While the visitor has zoomed in with two fingers, one finger moves about in the picture and does not turn to the next.
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const look = () => row.current?.toggleAttribute('data-zoomed', view.scale > 1.02)
    view.addEventListener('resize', look)
    return () => view.removeEventListener('resize', look)
  }, [])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
      // The command menu would open over the viewer and fight it for the keyboard.
      event.stopPropagation()
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[event.key]
    if (to === undefined) return
    event.preventDefault()
    go(to)
  }

  function onClick(event: MouseEvent) {
    if (!(event.target as Element).closest('button, .shot-view__picture, .shot-view__caption')) onBeside()
  }

  return (
    // Not the library's own scroll lock: the strip's hook uses the site's (lockScroll).
    <Dialog.Root
      modal="trap-focus"
      disablePointerDismissal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(next) => !next && onGone()}
    >
      <Dialog.Portal>
        <Dialog.Popup
          ref={popup}
          initialFocus={popup}
          finalFocus={returnTo}
          // It covers the whole window, so a screen reader stays inside as well.
          aria-modal="true"
          data-travels={travels || undefined}
          data-lenis-prevent
          onKeyDown={onKeyDown}
          onClick={onClick}
          className={`shot-view ground-ink ${phone ? 'phone' : ''}`}
        >
          <Dialog.Title className="sr-only">{app.name} screenshots</Dialog.Title>

          <div className="shot-view__head">
            {last > 0 && (
              <p aria-hidden="true" className="tabular-nums">
                {at + 1} / {shots.length}
              </p>
            )}
            <Dialog.Close aria-label="Close" className="shot-view__button ml-auto">
              <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="m4 4 12 12M16 4 4 16" />
              </svg>
            </Dialog.Close>
          </div>

          <div
            ref={place}
            onScroll={(event) => {
              const el = event.currentTarget
              if (el.clientWidth) note(Math.max(0, Math.min(last, Math.round(el.scrollLeft / el.clientWidth))))
            }}
            tabIndex={-1}
            className="shot-view__row"
          >
            {shots.map((shot, i) => {
              const { width, height } = shotSize(shot)
              const on = i === at
              const close = i >= near[0] && i <= near[1]
              // What the strip already shows, or the smallest copy where it has not got that far.
              const preview = previews[i] ?? (close ? asset(copiesOf(app, shot, width)[0].file) : undefined)
              const still = (
                <>
                  {preview && <img src={preview} alt="" decoding="sync" className="absolute inset-0 size-full" />}
                  <img
                    src={close ? asset(shot.file) : undefined}
                    alt={shot.alt}
                    width={width}
                    height={height}
                    decoding="async"
                    fetchPriority={on ? 'high' : 'low'}
                    className="relative block size-full"
                  />
                </>
              )
              return (
                <div key={shot.file} data-current={on || undefined} aria-hidden={!on} className="shot-view__item">
                  <div
                    data-frame={shot.frame}
                    className="shot-view__picture"
                    style={{ '--w': width, '--h': height } as CSSProperties}
                  >
                    {/* A loop plays here too, but only the one on screen, so no hidden button takes the keyboard. */}
                    {shot.video && on ? (
                      <ShotVideo shot={{ ...shot, video: shot.video }} width={width} height={height} still={still} poster={copiesOf(app, shot, width).at(-1)?.file} />
                    ) : (
                      still
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="shot-view__foot">
            <p className="shot-view__caption">{caption && <span>{caption}</span>}</p>
            {last > 0 && (
              <div className="flex flex-none gap-2">
                <button type="button" aria-label="Previous screenshot" aria-disabled={at === 0} onClick={() => go(at - 1)} className="shot-view__button">
                  <span aria-hidden="true">←</span>
                </button>
                <button type="button" aria-label="Next screenshot" aria-disabled={at === last} onClick={() => go(at + 1)} className="shot-view__button">
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
          {last > 0 && (
            <p aria-live="polite" className="sr-only">
              {moved && `Screenshot ${at + 1} of ${shots.length}: ${shots[at].alt}`}
            </p>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
