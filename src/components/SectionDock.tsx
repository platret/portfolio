import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from '../router/router'

export type DockItem = {
  /** Id of the section on this page. */
  id: string
  /** The short, big part: '2026', '1st'. */
  figure: string
  /** The words after it, from 768 px. Phones show the figure alone; screen readers always get both. */
  name?: string
}

type Props = {
  label: string
  /** Path of the page the dock is on: '/history'. */
  page: string
  items: readonly DockItem[]
  active: string | null
  /** 'start' sets the dock on the left from 1024 px, over a column that has room for it. */
  align?: 'center' | 'start'
}

/** The page's own dock: one black bar across the edge of the orange that reaches every part of the page.
 *  It sticks under the header while the page scrolls, and an orange marker slides to where you are.
 *  Put it first inside a `relative` wrapper around the sheets it belongs to. */
export function SectionDock({ label, page, items, active, align = 'center' }: Props) {
  const list = useRef<HTMLUListElement>(null)
  const [marker, setMarker] = useState<{ x: number; width: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const cell = list.current?.querySelector<HTMLElement>('[aria-current]')?.parentElement
      setMarker(cell ? { x: cell.offsetLeft, width: cell.offsetWidth } : null)
    }
    measure()
    // The bar changes width with the screen and once more when the font arrives.
    const observer = new ResizeObserver(measure)
    if (list.current) observer.observe(list.current)
    return () => observer.disconnect()
  }, [active])

  return (
    <div className={`pointer-events-none sticky top-[calc(var(--header-h)+2.5rem)] z-30 flex h-0 justify-center px-3 md:px-12 ${align === 'start' ? 'lg:justify-start' : ''}`}>
      <nav aria-label={label} className="dock pointer-events-auto h-14 -translate-y-1/2 rounded-full p-1.5">
        <ul ref={list} className="relative flex h-full">
          <li
            aria-hidden="true"
            className="dock-marker absolute inset-y-0 left-0 rounded-full bg-[#ff4a17]"
            style={marker ? { width: marker.width, transform: `translateX(${marker.x}px)` } : { opacity: 0 }}
          />
          {items.map((item) => {
            const on = item.id === active
            return (
              <li key={item.id} className="relative">
                <Link
                  to={`${page}#${item.id}`}
                  replace
                  aria-current={on ? 'true' : undefined}
                  className={`flex h-full min-w-11 items-center gap-2 whitespace-nowrap rounded-full px-4 font-sans transition-colors duration-300 md:px-5 ${on ? 'text-ink' : 'text-[#f2f0eb] hover:text-white'}`}
                >
                  <span className="text-[1.05rem] font-bold tracking-[-0.03em] tabular-nums">{item.figure}</span>
                  {item.name && (
                    <span className={`sr-only text-[0.85rem] lg:not-sr-only ${on ? 'lg:text-ink/75' : 'lg:text-[#f2f0eb]/65'}`}>{item.name}</span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
