import { useEffect, useRef } from 'react'
import { EASE_OUT_CSS } from '../lib/motion'
import { ROUTE_EVENT } from '../lib/ui'

const HOVER_SELECTOR = 'a, button, [data-cursor="hover"]'
const INK = '#0a0a0a'
const PAPER = '#f2f0eb'

/** Reads any CSS colour (hex, rgb, oklch, color-mix) by painting it, and caches the answer. */
const lightness = (() => {
  const cache = new Map<string, number>()
  let ctx: CanvasRenderingContext2D | null = null
  return (color: string) => {
    let hit = cache.get(color)
    if (hit !== undefined) return hit
    ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (!ctx) return -1
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    // -1: see-through, look further down the stack
    hit = a < 128 ? -1 : 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    cache.set(color, hit)
    return hit
  }
})()

/** The ground under a point: the first opaque background in the stack of everything there.
 *  Ink reads better from orange up (about 0.18), paper below it. */
function dotColor(x: number, y: number) {
  for (const node of document.elementsFromPoint(x, y)) {
    const l = lightness(getComputedStyle(node).backgroundColor)
    if (l >= 0) return l > 0.18 ? INK : PAPER
  }
  return PAPER
}

export function Cursor() {
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ring.current
    const inner = dot.current
    if (!el || !inner) return

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const pos = { x: target.x, y: target.y }
    let visible = false
    let frame = 0
    let raf = 0
    let tone = ''
    // The ground can change under a still pointer (a scroll, a page change), so look again every few frames.
    const look = () => {
      const next = dotColor(target.x, target.y)
      if (next === tone) return
      tone = next
      inner.style.backgroundColor = next
      // a rim of the other tone keeps it visible over a photograph or a shader too, and paper on a white screenshot
      inner.style.boxShadow = `0 0 0 1.5px ${next === INK ? 'rgba(242,240,235,0.6)' : 'rgba(10,10,10,0.6)'}`
    }

    const onMove = (e: PointerEvent) => {
      target.x = e.clientX
      target.y = e.clientY
      if (!visible) {
        visible = true
        el.style.opacity = '1'
        look()
      }
    }
    const onLeave = () => {
      visible = false
      el.style.opacity = '0'
    }
    const paint = (under: Element | null) => {
      const hit = under?.closest?.(HOVER_SELECTOR)
      inner.style.transform = hit ? 'scale(3.2)' : 'scale(1)'
      // big over a link, and see-through so the words under it still read
      inner.style.opacity = hit ? '0.35' : '1'
    }
    const onOver = (e: PointerEvent) => paint(e.target as Element | null)
    // The link under the pointer is gone after a page change: look again at what is there now.
    const onRoute = () => paint(visible ? document.elementFromPoint(target.x, target.y) : null)

    const tick = () => {
      pos.x += (target.x - pos.x) * 0.16
      pos.y += (target.y - pos.y) * 0.16
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
      if (visible && ++frame % 6 === 0) look()
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerover', onOver, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener(ROUTE_EVENT, onRoute)
    raf = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener(ROUTE_EVENT, onRoute)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      ref={ring}
      data-site-cursor
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[90] opacity-0"
      style={{ transition: `opacity 0.6s ${EASE_OUT_CSS}` }}
    >
      <div
        ref={dot}
        className="-ml-[6px] -mt-[6px] h-3 w-3 rounded-full bg-paper"
        style={{ transition: `transform 0.6s ${EASE_OUT_CSS}, opacity 0.6s ${EASE_OUT_CSS}, background-color 0.3s ${EASE_OUT_CSS}` }}
      />
    </div>
  )
}
