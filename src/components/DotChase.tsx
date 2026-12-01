import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useIsTouch } from '../hooks/useIsTouch'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { toast } from '../lib/ui'
import { Link } from '../router/router'

// The orange dot from the tab icon got loose on the 404 page. It runs from the pointer,
// tires after a sprint, and gets smaller every time it is caught. Five catches win.

const GOAL = 5
const SIZE = 30 // px at the start; each catch takes off a few
const FEAR = 130 // px: how close the pointer may come before the dot runs
const SPEED = 9 // px per frame when fleeing
const STAMINA = 70 // frames of running before it has to stop
const REST = 45 // frames it stands still, panting
const BEST_KEY = 'portfolio:dot-best'

type Phase = 'idle' | 'playing' | 'won'

function readBest(): number | null {
  try {
    const value = Number(localStorage.getItem(BEST_KEY))
    return value > 0 ? value : null
  } catch {
    return null
  }
}

export function DotChase() {
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const field = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLButtonElement>(null)
  // Everything the animation loop touches lives in a ref, so a frame never waits for React.
  const state = useRef({ x: 0, y: 0, px: -1e4, py: -1e4, run: 0, rest: 0, size: SIZE, started: 0 })
  const [phase, setPhase] = useState<Phase>('idle')
  const [caught, setCaught] = useState(0)
  const [best, setBest] = useState<number | null>(() => readBest())
  const [time, setTime] = useState<number | null>(null)

  const place = () => {
    const s = state.current
    dot.current?.style.setProperty('transform', `translate(${s.x - s.size / 2}px, ${s.y - s.size / 2}px)`)
    dot.current?.style.setProperty('--size', `${s.size}px`)
    dot.current?.toggleAttribute('data-tired', s.rest > 0)
  }

  /** Somewhere in the field, away from the pointer. */
  const hop = () => {
    const box = field.current?.getBoundingClientRect()
    if (!box) return
    const s = state.current
    for (let tries = 0; tries < 20; tries++) {
      s.x = s.size + Math.random() * (box.width - s.size * 2)
      s.y = s.size + Math.random() * (box.height - s.size * 2)
      if (Math.hypot(s.x - s.px, s.y - s.py) > FEAR * 1.5) break
    }
    place()
  }

  useEffect(() => {
    const box = field.current?.getBoundingClientRect()
    if (!box) return
    state.current.x = box.width * 0.72
    state.current.y = box.height * 0.5
    place()
  }, [])

  useEffect(() => {
    if (phase === 'won') return
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const box = field.current?.getBoundingClientRect()
      if (!box) return
      const s = state.current
      if (s.rest > 0) {
        s.rest -= 1
        place()
        return
      }
      const dx = s.x - s.px
      const dy = s.y - s.py
      const distance = Math.hypot(dx, dy)
      if (distance > FEAR || distance === 0) {
        s.run = Math.max(0, s.run - 1)
        return
      }
      if (reduced) {
        // No gliding for people who asked for less motion: it simply is somewhere else.
        hop()
        return
      }
      const push = SPEED * (1 - distance / FEAR) + 2
      let x = s.x + (dx / distance) * push
      let y = s.y + (dy / distance) * push
      const margin = s.size / 2 + 4
      const cornered = x < margin || y < margin || x > box.width - margin || y > box.height - margin
      x = Math.min(box.width - margin, Math.max(margin, x))
      y = Math.min(box.height - margin, Math.max(margin, y))
      // Pinned against a wall, it slips sideways along it instead of freezing.
      if (cornered) {
        x += (dy / distance) * push
        y -= (dx / distance) * push
        x = Math.min(box.width - margin, Math.max(margin, x))
        y = Math.min(box.height - margin, Math.max(margin, y))
      }
      s.x = x
      s.y = y
      s.run += 1
      if (s.run > STAMINA) {
        s.run = 0
        s.rest = REST
      }
      place()
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, reduced])

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    // Touch has no hover: there the dot only hops after a catch.
    if (event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    state.current.px = event.clientX - box.left
    state.current.py = event.clientY - box.top
    if (phase === 'idle') {
      state.current.started = performance.now()
      setPhase('playing')
    }
  }

  const onLeave = () => {
    state.current.px = -1e4
    state.current.py = -1e4
  }

  const catchIt = () => {
    if (phase === 'won') return
    const s = state.current
    if (!s.started) s.started = performance.now()
    const next = caught + 1
    setCaught(next)
    if (next >= GOAL) {
      const seconds = Math.round((performance.now() - s.started) / 100) / 10
      setTime(seconds)
      setPhase('won')
      const record = best === null || seconds < best
      if (record) {
        setBest(seconds)
        try {
          localStorage.setItem(BEST_KEY, String(seconds))
        } catch {
          // Private windows may refuse storage; the record just does not stick.
        }
      }
      toast(record ? `Caught it in ${seconds} s. A new best.` : `Caught it in ${seconds} s. Best is ${best} s.`)
      return
    }
    if (phase === 'idle') setPhase('playing')
    s.size = Math.max(14, s.size - 4)
    s.run = 0
    s.rest = 0
    hop()
  }

  const again = () => {
    const s = state.current
    s.size = SIZE
    s.started = performance.now()
    s.run = 0
    s.rest = 0
    setCaught(0)
    setTime(null)
    setPhase('playing')
    hop()
  }

  return (
    <section aria-labelledby="chase-title" className="mt-14 md:mt-20">
      <div className="flex items-end justify-between gap-6 text-[0.7rem] uppercase tracking-[0.08em] text-paper/50 md:text-xs">
        <h2 id="chase-title" className="font-[inherit]">
          While you are here: catch the dot
        </h2>
        <p aria-live="polite">
          <span className="text-paper">{caught}</span> / {GOAL}
          {best !== null && <span className="ml-4 hidden sm:inline">Best {best} s</span>}
        </p>
      </div>
      <div
        ref={field}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="dot-field relative mt-3 h-[44svh] min-h-64 touch-manipulation overflow-hidden border-y border-paper/15 md:mt-4"
      >
        <button
          ref={dot}
          type="button"
          onClick={catchIt}
          disabled={phase === 'won'}
          aria-label={`Catch the dot, ${caught} of ${GOAL} caught`}
          data-cursor="hover"
          className="dot-chase absolute left-0 top-0 rounded-full bg-accent outline-offset-4"
        />
        {phase === 'won' && (
          <div className="absolute inset-0 grid place-items-center bg-ink/60 text-center">
            <div>
              <p className="font-display text-[clamp(2.5rem,6vw,5rem)] leading-none">Got it{time !== null ? ` in ${time} s` : ''}.</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs">
                <button type="button" onClick={again} data-cursor="hover" className="min-h-11 border-b border-paper/40 hover:border-paper">
                  Play again
                </button>
                <Link to="/" data-cursor="hover" className="inline-flex min-h-11 items-center border-b border-paper/40 hover:border-paper">
                  Now take me home
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="mt-3 text-[0.7rem] leading-[1.7] text-paper/50">
        {touch
          ? 'Tap it five times. It hops away and shrinks each time.'
          : reduced
            ? 'It hops away when you come close. Click it five times.'
            : 'It runs from your pointer, but it tires. Click it five times; it shrinks each time.'}
      </p>
    </section>
  )
}
