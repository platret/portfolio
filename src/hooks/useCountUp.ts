import { useEffect, useRef, useState } from 'react'

const DURATION = 1200

/** Fast at first, then a long arrival. */
const ease = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

export function useCountUp(target: number, active: boolean, instant: boolean) {
  const [value, setValue] = useState(0)
  const started = useRef(false)

  useEffect(() => {
    if (instant || !active || started.current) return
    started.current = true

    let start = 0
    const step = (now: number) => {
      start ||= now
      const t = (now - start) / DURATION
      setValue(Math.round(target * ease(t)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  }, [target, active, instant])

  return instant ? target : value
}
