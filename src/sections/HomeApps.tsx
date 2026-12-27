import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { AppIcon } from '../components/apps/AppIcon'
import { AppStage } from '../components/apps/AppStage'
import { Film } from '../components/apps/Film'
import { apps, KIND_LABEL, SPOTLIGHT, type App, type AppFilm } from '../content/apps'
import { appBySlug, countWord, showcaseApps } from '../lib/apps'
import { Link } from '../router/router'

const LINK = 'label inline-flex min-h-11 items-center gap-2 border-b transition-[color,border-color] duration-500'

/** Rows beside the film. Every featured app has one; others fill up to this many. */
const ROWS = 6

function rowsBeside(spot: App): App[] {
  const rest = showcaseApps.filter((app) => app.slug !== spot.slug)
  const featured = rest.filter((app) => app.featured !== undefined)
  const more = rest.filter((app) => app.featured === undefined).slice(0, Math.max(0, ROWS - featured.length))
  return rest.filter((app) => featured.includes(app) || more.includes(app))
}

/** How long the screen keeps the app once the pointer has left, in ms: enough to cross the gap between a row and the screen. */
const STAY = 300

/** What the screen shows while a row is pointed at: the app's colour, its line and its real screens,
 *  in the film's own shape, with a caption where the film's caption is. */
function Preview({ app, film, on }: { app: App; film: AppFilm; on: boolean }) {
  return (
    <div className="home-preview__app" data-on={on}>
      <div className="overflow-hidden rounded-[10px] border border-paper/10">
        <div className="relative font-sans" style={{ aspectRatio: `${film.width} / ${film.height}`, backgroundColor: app.card.tint, color: app.card.light ? '#ffffff' : '#0b0b0b' }}>
          <div className="flex items-start gap-3.5 p-5 xl:p-6">
            <AppIcon app={app} size={48} />
            <div className="min-w-0">
              <p className="text-[1.5rem] font-bold leading-none tracking-[-0.045em]">{app.name}</p>
              <p className="mt-1.5 max-w-[40ch] text-pretty text-[0.95rem] leading-[1.3] opacity-80">{app.tagline}</p>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[58%]">
            <AppStage app={app} className="h-full" />
          </div>
        </div>
      </div>
      <p className="label mt-4 flex justify-between gap-6 text-paper/55">
        <span>{KIND_LABEL[app.kind]}</span>
        <span className="tabular-nums">{app.year}</span>
      </p>
    </div>
  )
}

/** The apps on the home page, in one band on ink: the newest app and its launch film, and a row for
 *  each of the others. Moving a mouse over a row, or focusing it, puts that app on the screen until
 *  the focus leaves, or the pointer leaves both the rows and the screen. Escape, a click on the
 *  screen (which says so while the pointer is on it) or moving the focus to the film brings the film
 *  back at once. The rows stand beside the film only where that works: from
 *  1280 px with a mouse (the `beside:` variant in index.css). Everywhere else they are a grid under
 *  it, and each says what its app is in a line of its own (.home-row__line).
 *  Which app is the newest is SPOTLIGHT in apps.ts; `npm run check` makes sure it has a film. */
export function HomeApps() {
  const spot = appBySlug(SPOTLIGHT)
  const rows = spot ? rowsBeside(spot) : showcaseApps.slice(0, ROWS)
  const screen = useRef<HTMLDivElement>(null)
  // `last` stays on the screen while it fades back to the film; `seen` keeps what was shown, so it is there at once the next time.
  const [on, setOn] = useState(false)
  const [last, setLast] = useState<string | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const [away, setAway] = useState(false)
  // After Escape the row under the pointer stays quiet until the pointer enters a row again.
  const dismissed = useRef(false)

  function show(slug: string) {
    // A film that is running is never covered.
    const video = screen.current?.querySelector('video')
    if (!spot?.film || (video && !video.paused)) return
    setLast(slug)
    setSeen((list) => (list.includes(slug) ? list : [...list, slug]))
    setOn(true)
    setAway(false)
  }
  // On a move, not on entering: a page that scrolls under a resting mouse must not change the screen.
  const point = (slug: string) => (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || dismissed.current) return
    if (on && last === slug) setAway(false)
    else show(slug)
  }
  const hide = () => setOn(false)
  const leave = () => setAway(true)
  const dim = (slug: string) => on && last !== slug

  // The pointer has left: the film comes back, unless the pointer reaches the screen or a row first.
  useEffect(() => {
    if (!on || !away) return
    const timer = window.setTimeout(() => setOn(false), STAY)
    return () => window.clearTimeout(timer)
  }, [on, away])

  // Escape puts the film back, wherever the focus is.
  useEffect(() => {
    if (!on) return
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      dismissed.current = true
      setOn(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [on])

  return (
    <section aria-labelledby="apps-title" className="px-5 py-16 md:px-12 md:py-20 lg:py-[min(11vh,6.5rem)]">
      <div className="grid gap-x-8 gap-y-10 md:grid-cols-12 beside:gap-y-0">
        <div className="flex flex-col items-start justify-between gap-y-8 md:col-span-5 beside:col-span-3">
          <h2 id="apps-title" className="font-display text-[clamp(3rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]">
            {countWord(apps.length)} apps.
          </h2>

          {spot && (
            <div>
              <p className="label flex items-center gap-3 text-paper/50">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
                New, out now
              </p>
              <div className="mt-4 flex items-center gap-3.5">
                <AppIcon app={spot} size={56} className="w-12 xl:w-14" />
                <div className="min-w-0 font-sans">
                  <h3 className="text-[1.6rem] font-bold leading-none tracking-[-0.045em]">{spot.name}</h3>
                  <p className="mt-1.5 text-[0.9rem] leading-none text-paper/60">{KIND_LABEL[spot.kind]}</p>
                </div>
              </div>
              <p className="mt-4 max-w-[30ch] text-pretty font-sans text-[1.05rem] font-medium leading-[1.35] tracking-[-0.01em] text-paper/80">{spot.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-x-7">
                <Link to={`/apps/${spot.slug}`} className={`${LINK} border-paper/25 hover:border-paper`}>
                  Open {spot.name} <span aria-hidden="true">→</span>
                </Link>
                {spot.installUrl && (
                  <a href={spot.installUrl} target="_blank" rel="noreferrer" className={`${LINK} border-transparent text-paper/60 hover:text-paper`}>
                    Download <span aria-hidden="true">↗</span>
                    <span className="sr-only">
                      {' '}
                      {spot.name}, opens in a new tab
                    </span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {spot?.film && (
          <div ref={screen} onPlayCapture={hide} onFocus={hide} className="relative md:col-span-7 beside:col-span-6">
            <Film film={spot.film} name={spot.name} />
            <div aria-hidden="true" className="home-preview" data-on={on} onPointerEnter={() => setAway(false)} onPointerLeave={leave} onClick={hide}>
              {seen.map((slug) => {
                const app = appBySlug(slug)
                return app && spot.film ? <Preview key={slug} app={app} film={spot.film} on={slug === last} /> : null
              })}
              {/* Where the film's play button is, so two presses on one spot play it. */}
              <div className="film home-preview__back" style={{ aspectRatio: `${spot.film.width} / ${spot.film.height}` }}>
                <span className="film-pill film-pill--plain">Back to the film</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col md:col-span-12 beside:col-span-3">
          <ul className="grid gap-x-8 md:grid-cols-2 beside:flex beside:flex-1 beside:flex-col" onPointerLeave={leave}>
            {rows.map((app) => (
              <li
                key={app.slug}
                className="border-t border-paper/15 md:last:odd:col-span-2 beside:flex-1"
                onPointerEnter={() => (dismissed.current = false)}
                onPointerMove={point(app.slug)}
                onFocus={(event) => event.target.matches(':focus-visible') && show(app.slug)}
                onBlur={hide}
              >
                <Link
                  to={`/apps/${app.slug}`}
                  className="group flex h-full min-h-[3.75rem] flex-col py-2.5 beside:justify-center"
                >
                  <span className="flex items-center gap-3.5">
                    {/* The rows that are not on the screen step back: icon and name only, so the small lines stay readable. */}
                    <AppIcon app={app} size={40} className={`w-10 transition-opacity duration-500 ${dim(app.slug) ? 'opacity-45' : ''}`} place="row" />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate font-sans text-[1.15rem] font-semibold leading-[1.15] tracking-[-0.03em] transition-opacity duration-500 ${dim(app.slug) ? 'opacity-60' : ''}`}
                      >
                        {app.name}
                        <span className="sr-only">, </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[0.7rem] text-paper/55">
                        {KIND_LABEL[app.kind]}
                        <span className="sr-only">. </span>
                      </span>
                    </span>
                    <span aria-hidden="true" className="label text-paper/45 transition-[translate,color] duration-500 ease-out-expo motion-safe:group-hover:translate-x-1.5 group-hover:text-paper">
                      →
                    </span>
                  </span>
                  {/* One element: a line to read where the screen cannot show the app, and only spoken where it can. */}
                  <span className="home-row__line">{app.tagline}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/apps" className="label flex min-h-11 items-center justify-between gap-2 border-t border-paper/15 text-paper/60 transition-colors duration-500 hover:text-paper beside:min-h-[3.25rem]">
            All {apps.length} apps <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
