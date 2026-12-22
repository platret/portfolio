import { Film } from '../components/apps/Film'
import { SPOTLIGHT } from '../content/apps'
import { appBySlug } from '../lib/apps'
import { Link } from '../router/router'

const LINK = 'label inline-flex min-h-11 items-center gap-2 border-b transition-[color,border-color] duration-500'

/** The newest app's launch film, on the ink ground just before the apps rail.
 *  Which app is SPOTLIGHT in apps.ts; `npm run check` makes sure it has a film. */
export function Launch() {
  const app = appBySlug(SPOTLIGHT)
  if (!app?.film) return null

  return (
    <section aria-labelledby="launch-title" className="px-5 pt-20 md:px-12 md:pt-[16vh]">
      <div className="grid gap-12 md:grid-cols-12 md:items-end md:gap-x-8">
        <div className="md:col-span-4">
          <p className="label flex items-center gap-3 text-paper/50">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
            New, out now
          </p>
          {/* A long name gets a smaller size, so it stays inside its column beside the film. */}
          <h2
            id="launch-title"
            className={`mt-5 font-display leading-[0.86] tracking-[-0.05em] ${app.name.length > 7 ? 'text-[clamp(2.6rem,5.8vw,6.6rem)]' : 'text-[clamp(3.2rem,6.6vw,7.5rem)]'}`}
          >
            {app.name}.
            <br />
            <span className="text-paper/45">Free.</span>
          </h2>
          <p className="mt-8 max-w-[34ch] text-pretty text-[0.8rem] leading-[1.75] text-paper/65 md:mt-12 md:text-sm">{app.tagline}</p>
          <div className="mt-8 flex flex-wrap gap-x-8">
            <Link to={`/apps/${app.slug}`} className={`${LINK} border-paper/25 hover:border-paper`}>
              Open {app.name} <span aria-hidden="true">→</span>
            </Link>
            {app.installUrl && (
              <a href={app.installUrl} target="_blank" rel="noreferrer" data-cursor="hover" className={`${LINK} border-transparent text-paper/60 hover:text-paper`}>
                Download for Mac <span aria-hidden="true">↗</span>
                <span className="sr-only">, opens in a new tab</span>
              </a>
            )}
          </div>
        </div>
        <Film film={app.film} name={app.name} className="md:col-span-8" />
      </div>
    </section>
  )
}
