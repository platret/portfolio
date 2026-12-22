import { useLayoutEffect, useRef, useState } from 'react'
import { Blade } from '../components/Blade'
import { nav } from '../content/nav'
import { Link, useRoute } from '../router/router'

/** The phone's navigation: one black bar within reach of the thumb, on every page.
 *  The orange marker slides to the page you are on. */
export function PhoneBar() {
  const { route, pathname } = useRoute()
  const list = useRef<HTMLUListElement>(null)
  const [marker, setMarker] = useState<{ x: number; width: number } | null>(null)
  const items = [{ id: 'home', label: 'Home', to: '/' }, ...nav]
  const at = route.nav ?? (route.id === 'home' ? 'home' : null)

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
  }, [at])

  return (
    <nav aria-label="Main" className="phone-bar">
      <ul ref={list} className="relative flex h-full">
        <li
          aria-hidden="true"
          className="dock-marker absolute inset-y-0 left-0 rounded-full bg-[#ff4a17]"
          style={marker ? { width: marker.width, transform: `translateX(${marker.x}px)` } : { opacity: 0 }}
        />
        {items.map((item) => {
          const on = item.id === at
          return (
            <li key={item.id} className="relative">
              <Link to={item.to} aria-current={on ? (pathname === item.to ? 'page' : 'true') : undefined} className={`phone-bar__item ${on ? 'text-ink' : 'text-[#f2f0eb]'}`}>
                {item.id === 'home' ? (
                  <>
                    <Blade className={`size-[1.6rem] ${on ? '' : 'text-[#ff4a17]'}`} />
                    <span className="sr-only">Alex, home</span>
                  </>
                ) : (
                  item.label
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
