import { useEffect, useRef } from 'react'

/** Film grain over the page. A 160px noise tile is painted once on a canvas and repeated as a
 *  background: an SVG turbulence filter over the whole screen was redrawn on every scroll frame,
 *  which phones felt as lag. */
export function Grain() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    const size = 160
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!el || !ctx) return
    const img = ctx.createImageData(size, size)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    el.style.backgroundImage = `url(${canvas.toDataURL('image/png')})`
  }, [])

  return <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] bg-[length:160px_160px] opacity-[0.035]" />
}
