import { Blade } from '../components/Blade'
import { nav } from '../content/nav'
import { useMarker } from '../hooks/useMarker'
import { Link, useRoute } from '../router/router'

/** The phone's navigation: one black bar within reach of the thumb, on every page.
 *  The orange marker slides to the page you are on. */
export function PhoneBar() {
  const { route, pathname } = useRoute()
  const items = [{ id: 'home', label: 'Home', to: '/' }, ...nav]
  const at = route.nav ?? (route.id === 'home' ? 'home' : null)
  const { list, marker } = useMarker(at)

  return (
    <nav aria-label="Main" className="phone-bar">
      <ul ref={list} className="relative flex h-full">
        <li
          aria-hidden="true"
          className="dock-marker absolute inset-y-0 left-0 rounded-full bg-[#ff4a17]"
          {...marker}
        />
        {items.map((item) => {
          const on = item.id === at
          return (
            <li key={item.id} className="relative">
              <Link to={item.to} aria-current={on ? (pathname === item.to ? 'page' : 'true') : undefined} className={`phone-bar__item ${on ? 'text-ink' : 'text-[#f2f0eb]'}`}>
                {item.id === 'home' ? (
                  <>
                    <Blade className={`size-[min(1.6rem,8vw)] ${on ? '' : 'text-[#ff4a17]'}`} />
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
