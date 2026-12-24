import { useLayoutEffect, useRef } from 'react'
import { EASE_OUT_CSS } from '../lib/motion'

/** Fades an element in again, for 180 ms, each time `key` changes: a hard cut, then the new contents, as between
 *  two pages. The element is not remounted, so a video inside keeps its place. */
export function useFadeOnChange<T extends HTMLElement>(key: string | undefined) {
  const ref = useRef<T>(null)
  const last = useRef(key)

  useLayoutEffect(() => {
    if (last.current === key) return
    last.current = key
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const fade = ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASE_OUT_CSS })
    return () => fade?.cancel()
  }, [key])

  return ref
}
