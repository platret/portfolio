import { useLayoutEffect, useRef, useState } from 'react'

type Marker = { x: number; width: number; shown: boolean; slide: boolean }

/** The orange marker of a dock (.dock-marker in index.css). Put `list` on the <ul> that holds it: the marker lies
 *  under the item whose link has aria-current. Between two items it slides. When nothing is current it fades
 *  out where it is, and the next time it fades in where it belongs instead of travelling there. */
export function useMarker(active: string | null) {
  const list = useRef<HTMLUListElement>(null)
  const [marker, setMarker] = useState<Marker | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const cell = list.current?.querySelector<HTMLElement>('[aria-current]')?.parentElement
      setMarker((last) => (cell ? { x: cell.offsetLeft, width: cell.offsetWidth, shown: true, slide: last?.shown ?? false } : last && { ...last, shown: false }))
    }
    measure()
    // The bar changes width with the screen and once more when the font arrives.
    const observer = new ResizeObserver(measure)
    if (list.current) observer.observe(list.current)
    return () => observer.disconnect()
  }, [active])

  return {
    list,
    marker: {
      'data-slide': marker?.slide || undefined,
      style: { width: marker?.width, transform: `translateX(${marker?.x ?? 0}px)`, opacity: marker?.shown ? 1 : 0 },
    },
  }
}
