import { useState, type CSSProperties } from 'react'
import { KIND_LABEL } from '../../content/apps'
import { countWord, nextApps, showcaseApps } from '../../lib/apps'
import { Link } from '../../router/router'
import { Arrow } from '../Arrow'
import { AppIcon } from './AppIcon'
import { AppStage } from './AppStage'
import './app-pager.css'

/** The next three apps in the order of the Apps page, as bands in their own colours, and the way back to all of them.
 *  One band is always open. A mouse or the keyboard opens another; a press anywhere goes to the app, on a touch
 *  screen with the first tap. */
export function AppPager({ slug }: { slug: string }) {
  const [open, setOpen] = useState(0)

  return (
    <nav aria-labelledby="next-apps">
      <h2 id="next-apps" className="label text-paper/60">
        Next apps
      </h2>
      <ul className="app-bands mt-6 font-sans">
        {nextApps(slug, 3).map((app, i) => (
          <li
            key={app.slug}
            className="app-band"
            data-open={i === open || undefined}
            data-below={i > open || undefined}
            style={{ '--i': i, '--tint': app.card.tint, backgroundColor: app.card.tint, color: app.card.light ? '#ffffff' : '#0b0b0b' } as CSSProperties}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(i)}
            onFocus={() => setOpen(i)}
          >
            <div className="app-band__head">
              <AppIcon app={app} size={72} className="w-full" />
              <h3 className="font-display text-[clamp(2.25rem,4vw,4.25rem)] leading-none tracking-[-0.05em]">
                <Link to={`/apps/${app.slug}`} className="app-band__link">
                  {app.name}
                </Link>
              </h3>
              <p className="text-[0.95rem] opacity-75 lg:text-[1.05rem]">{KIND_LABEL[app.kind]}</p>
              <span aria-hidden="true" className="app-band__arrow">
                <Arrow className="h-5 w-5" />
              </span>
            </div>
            <p className="app-band__line text-pretty text-[1.1rem] leading-[1.35] tracking-[-0.01em] lg:text-[1.3rem]">{app.tagline}</p>
            <AppStage app={app} />
          </li>
        ))}
      </ul>
      <Link
        to="/apps"
        data-cursor="hover"
        className="label mt-4 inline-flex min-h-12 items-center text-paper/60 transition-colors duration-[600ms] ease-out-expo hover:text-paper"
      >
        All {countWord(showcaseApps.length).toLowerCase()} apps
      </Link>
    </nav>
  )
}
