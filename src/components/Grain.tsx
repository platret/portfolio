import { useEffect, useState } from 'react'

/** Film grain over the page. A 160px noise tile is painted once on a canvas and repeated as a
 *  background: an SVG turbulence filter over the whole screen was redrawn on every scroll frame,
 *  which phones felt as lag. */
export function Grain() {
  const [tile, setTile] = useState<string | null>(null)

  useEffect(() => {
    const size = 160
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const img = ctx.createImageData(size, size)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    setTile(canvas.toDataURL('image/png'))
  }, [])

  if (!tile) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] opacity-[0.035]"
      style={{ backgroundImage: `url(${tile})`, backgroundSize: '160px 160px' }}
    />
  )
}
