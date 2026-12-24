import { useEffect, useRef, useState } from 'react'
import type { AppFilm } from '../../content/apps'
import { posterCopy } from '../../content/pictures'
import { useIsMobile } from '../../hooks/useIsTouch'
import { asset } from '../../lib/paths'
import './film.css'

type Props = {
  film: AppFilm
  /** The app's name, for the label under the film. */
  name: string
  className?: string
}

/** A launch film with sound. It never plays on its own and loads nothing but the poster before the
 *  first play. Until then the whole poster is one play button of the site's own; from then on the
 *  browser's own controls run the film (keyboard, captions menu, full screen, picture in picture)
 *  rather than a homemade player. When it has played to the end, the poster and the button return. */
export function Film({ film, name, className = '' }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [started, setStarted] = useState(false)
  const phone = useIsMobile()
  // The focus was on the film when it ended: it goes back to the button once that can take it.
  const refocus = useRef(false)

  function play() {
    const el = video.current
    if (!el) return
    // Before play() and the focus: a video without controls cannot be focused.
    el.controls = true
    el.focus({ preventScroll: true })
    setStarted(true)
    // Refused (some web views allow no sound): the controls are there for a second try.
    el.play().catch(() => {})
  }

  function end() {
    const el = video.current
    if (!el) return
    // In full screen or picture in picture the browser's player stays: resetting would close it.
    // An iPhone's full-screen player is not the document's fullscreenElement: the video itself says so.
    const iphoneFull = (el as HTMLVideoElement & { webkitDisplayingFullscreen?: boolean }).webkitDisplayingFullscreen
    if (iphoneFull || document.fullscreenElement === el || document.pictureInPictureElement === el) return
    refocus.current = document.activeElement === el
    setStarted(false)
    el.load() // The poster shows again.
  }

  useEffect(() => {
    if (started || !refocus.current) return
    refocus.current = false
    button.current?.focus({ preventScroll: true })
  }, [started])

  return (
    <figure className={className}>
      <div className="film overflow-hidden rounded-[10px] border border-paper/10 bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
        <video
          ref={video}
          src={asset(film.file)}
          poster={asset(posterCopy(film.poster, phone ? 'phone' : 'desktop'))}
          width={film.width}
          height={film.height}
          controls={started}
          playsInline
          preload="none"
          aria-label={film.alt}
          onEnded={end}
          className="block h-auto w-full"
          style={{ aspectRatio: `${film.width} / ${film.height}` }}
        />
        <button ref={button} type="button" className="film-play" data-off={started} inert={started} onClick={play}>
          <span className="film-pill">
            <span aria-hidden="true" className="film-pill__disc">
              {/* Set a little to the right: a triangle's weight sits left of its box. */}
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                <path d="M4 2.5v9l7.5-4.5z" />
              </svg>
            </span>
            <span>
              Play the film<span className="sr-only"> about {name}, </span>
            </span>
            <span className="film-pill__length">{film.length}, with sound</span>
          </span>
        </button>
      </div>
      <figcaption className="label mt-4 text-paper/65">{name}, launch film</figcaption>
    </figure>
  )
}
