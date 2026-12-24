import { useRef, type PointerEvent } from 'react'
import { showcaseApps } from '../../lib/apps'
import { Link } from '../../router/router'
import { AppIcon } from './AppIcon'

/** How far the swell reaches, in icons, and how much the icon under the pointer grows. */
const REACH = 2.2
const GROW = 0.38

/** Every app as its real icon in a Mac-style dock, set across the edge of the orange: one press opens the app.
 *  Icons swell towards a mouse, as they do in the real one. The sizes are written straight to the
 *  elements, so nothing re-renders while the pointer moves. `to` leads somewhere else than the apps' own pages. */
export function AppDock({ to, label = 'All apps' }: { to?: (slug: string) => string; label?: string }) {
  const list = useRef<HTMLUListElement>(null)

  const swell = (event: PointerEvent) => {
    const el = list.current
    if (!el || event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cells = Array.from(el.children) as HTMLElement[]
    const box = el.getBoundingClientRect()
    // Distances are measured on the resting layout: the growing icons would chase the pointer otherwise.
    const rest = Number.parseFloat(getComputedStyle(el).getPropertyValue('--cell')) * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    const at = (event.clientX - (box.left + box.width / 2)) / rest + (cells.length - 1) / 2
    cells.forEach((cell, i) => {
      const near = Math.max(0, 1 - Math.abs(at - i) / REACH)
      cell.style.setProperty('--grow', String(1 + GROW * Math.sin((near * Math.PI) / 2) ** 2))
    })
  }
  const settle = () => {
    for (const cell of Array.from(list.current?.children ?? []) as HTMLElement[]) cell.style.removeProperty('--grow')
  }

  return (
    <div className="relative z-10 flex h-0 justify-center px-3">
      <nav aria-label={label} className="dock h-max -translate-y-1/2 rounded-[1.5rem] p-2 md:rounded-[2rem] md:px-4 md:pb-3 md:pt-4">
        <ul ref={list} className="app-dock flex items-end" onPointerMove={swell} onPointerLeave={settle}>
          {showcaseApps.map((app) => (
            <li key={app.slug}>
              <Link to={to ? to(app.slug) : `/apps/${app.slug}`} className="group block p-1 md:p-1.5">
                <span className="app-dock__icon block">
                  <AppIcon app={app} size={96} className="w-full" eager place="dock" />
                </span>
                <span className="sr-only md:not-sr-only md:mt-2 md:block md:text-center md:font-sans md:text-[0.8rem] md:text-[#f2f0eb]/75 md:group-hover:text-white">
                  {app.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
