import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppShot } from '../../content/apps'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { asset } from '../../lib/paths'
import { PlaySign } from './PlaySign'

type Props = {
  shot: AppShot & { video: string }
  width: number
  height: number
  /** The still image, shown instead of the loop to people who asked for reduced motion. */
  still: ReactNode
  /** Path under public/ of a smaller poster. Defaults to the screenshot itself. */
  poster?: string
  /** Where the pause button sits. 'top' for a picture whose lower edge is cut off. */
  corner?: 'top' | 'bottom'
  /** A link over the loop already says what it shows, so a screen reader is not told twice. */
  described?: boolean
}

// 36 px to look at and 44 px to press: the picture under it is a link of its own.
const BUTTON =
  "absolute z-10 inline-flex h-9 items-center gap-2 rounded-full border border-paper/20 bg-ink/70 px-3 text-[0.75rem] uppercase tracking-[0.08em] text-paper/80 backdrop-blur-sm transition-colors duration-300 after:absolute after:-inset-1 after:rounded-full after:content-[''] hover:border-paper/50 hover:text-paper active:border-paper active:duration-0"
const CORNER = { top: 'right-3 top-3', bottom: 'bottom-3 right-3 md:bottom-4 md:right-4' }

/** A short muted loop in place of a screenshot. It loads nothing until it is near the screen,
 *  plays only while at least half of it is in view, and has a pause button (anything that moves
 *  for more than five seconds needs one). Reduced motion gets the still screenshot. */
export function ShotVideo({ shot, width, height, still, poster = shot.file, corner = 'bottom', described = false }: Props) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), { threshold: [0, 0.5, 1] })
    observer.observe(video)
    return () => observer.disconnect()
  }, [reduced])

  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (visible && !paused) void video.play().catch(() => setPaused(true))
    else video.pause()
  }, [visible, paused])

  if (reduced) return still

  return (
    <div className="relative">
      <video
        ref={ref}
        src={asset(shot.video)}
        poster={asset(poster)}
        width={width}
        height={height}
        muted
        loop
        playsInline
        preload="none"
        aria-label={described ? undefined : shot.alt}
        aria-hidden={described || undefined}
        className="block h-auto w-full"
        style={{ aspectRatio: `${width} / ${height}` }}
      />
      <button type="button" onClick={() => setPaused((p) => !p)} data-cursor="hover" className={`${BUTTON} ${CORNER[corner]}`}>
        <PlaySign pause={!paused} />
        {paused ? 'Play' : 'Pause'}
      </button>
    </div>
  )
}
