import { useState } from 'react'
import { m } from 'framer-motion'
import { AppIcon } from '../components/apps/AppIcon'
import { apps } from '../content/apps'
import { competitions } from '../content/competitions'
import { history } from '../content/history'
import { nav, type NavId } from '../content/nav'
import { site } from '../content/site'
import { useIsTouch } from '../hooks/useIsTouch'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { showcaseApps } from '../lib/apps'
import { EASE_OUT, EASE_OUT_CSS, DUR } from '../lib/motion'
import { Link } from '../router/router'

const result = competitions.find((competition) => !competition.upcoming)

/** The first line of each row's right column, computed from the content. */
const datum: Record<NavId, string> = {
  apps: `${apps.length} apps`,
  history: `${history[0].year} – ${history[history.length - 1].year}`,
  competitions: result ? `${result.name} ${result.figure}, ${result.note.toLowerCase()}` : '',
  about: site.location,
}

/** A row starts when its word is about to come up over the lower edge, so its right column never stands there alone. */
const VIEW = { once: true, margin: '0px 0px -5% 0px' }

/** The line over a row, and under the last one: it draws from the left. */
const LINE = 'h-px origin-left bg-paper/[0.18]'
/** Seconds between one row and the next. */
const STEP = 0.06
const draw = { hidden: { scaleX: 0 }, shown: { scaleX: 1 } }
const rise = { hidden: { y: '110%' }, shown: { y: '0%' } }

/** The four doors of the home page: one row per section, each a single link. A row arrives the way the page
 *  heads do: its line draws, its word rises out of a mask, and everything else is simply there. */
export function HomeDoors() {
  const [hovered, setHovered] = useState<number | null>(null)
  const touch = useIsTouch()
  const reduced = useReducedMotion()
  const interactive = !touch && !reduced

  return (
    <nav aria-label="Sections" className="px-5 pb-4 pt-10 md:px-12 md:pb-[4vh] md:pt-[8vh]" onPointerLeave={() => setHovered(null)}>
      <ul>
        {nav.map((item, i) => {
          const isHover = hovered === i
          const dim = hovered !== null && !isHover
          const transform = isHover
            ? 'translate3d(2vw, 0, 0)'
            : hovered === i + 1
              ? 'translate3d(0, -0.9vw, 0)'
              : hovered === i - 1
                ? 'translate3d(0, 0.9vw, 0)'
                : 'translate3d(0, 0, 0)'

          return (
            <m.li
              key={item.id}
              onPointerEnter={interactive ? () => setHovered(i) : undefined}
              onPointerLeave={interactive ? () => setHovered(null) : undefined}
              initial={reduced ? false : 'hidden'}
              whileInView="shown"
              viewport={VIEW}
            >
              <Link
                to={item.to}
                className="relative grid py-6 -outline-offset-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-8 md:py-[2.6vw]"
                style={{
                  transform,
                  opacity: dim ? 0.3 : 1,
                  transition: `transform ${DUR.base}s ${EASE_OUT_CSS}, opacity ${DUR.fast}s ${EASE_OUT_CSS}`,
                }}
              >
                <m.span aria-hidden="true" className={`absolute inset-x-0 top-0 ${LINE}`} variants={draw} transition={{ duration: 0.6, ease: EASE_OUT, delay: i * STEP }} />
                <span className="block">
                  {/* The mask is a little taller than the line, or it would cut the p of Apps. */}
                  <span className="-my-[0.12em] block overflow-hidden py-[0.12em] font-display text-[9vw] leading-[0.95] tracking-[-0.02em] md:text-[clamp(2.2rem,5vw,6.5rem)]">
                    <m.span className="block" variants={rise} transition={{ duration: 0.7, ease: EASE_OUT, delay: i * STEP }}>
                      {item.label}
                    </m.span>
                  </span>
                  {item.id === 'apps' && showcaseApps.length > 0 && (
                    <span className="mt-4 flex flex-wrap gap-2 md:mt-5">
                      {showcaseApps.map((app) => (
                        <AppIcon key={app.slug} app={app} size={40} className="w-[min(2.5rem,calc((100vw-2.5rem-3.5rem)/8))]" />
                      ))}
                    </span>
                  )}
                </span>
                <span className="mt-4 block text-[0.7rem] leading-[1.6] text-paper/60 md:mt-0 md:max-w-[38ch] md:pt-[0.6vw] md:text-right md:text-xs">
                  <span className="block text-paper">{datum[item.id]}</span>
                  <span className="block">{item.blurb}</span>
                </span>
              </Link>
            </m.li>
          )
        })}
      </ul>
      <m.div className={LINE} initial={reduced ? false : 'hidden'} whileInView="shown" viewport={VIEW} variants={draw} transition={{ duration: 0.6, ease: EASE_OUT, delay: nav.length * STEP }} />
    </nav>
  )
}
