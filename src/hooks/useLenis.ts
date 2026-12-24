import { useEffect } from 'react'
import Lenis from 'lenis'
import { scroll } from '../lib/scroll'

export function useLenis(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    // It runs its own frame loop. It moves the real scroll position, so everything else listens to the page's scroll event.
    const lenis = new Lenis({ lerp: 0.08, smoothWheel: true, autoRaf: true })
    scroll.lenis = lenis
    return () => {
      lenis.destroy()
      scroll.lenis = null
    }
  }, [enabled])
}
