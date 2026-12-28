import { AppIcon } from '../components/apps/AppIcon'
import { appBySlug, countWord, showcaseApps } from '../lib/apps'
import { Link } from '../router/router'
import type { Params } from '../router/routes'
import { AppBody, AppTop } from './AppBody'
import { Shots } from './Shots'
import { HEADING } from './ui'
import { usePageGround } from './usePageGround'

/** An app at its own address: what the sheet shows, with the app's colour behind its name and first pictures. */
export default function AppPage({ params }: { params: Params }) {
  const app = appBySlug(params.slug)
  usePageGround(app?.card.tint ?? '#f2f0eb')
  // The route's valid() has already sent unknown slugs to the Not found page.
  if (!app) return null
  const others = showcaseApps.filter((other) => other !== app)

  return (
    <article className="phone ground-paper pb-14">
      <div
        className="rounded-b-[2rem] pb-8 pt-[calc(env(safe-area-inset-top,0px)+2.25rem)]"
        style={{ backgroundColor: app.card.tint, color: app.card.light ? '#ffffff' : '#0b0b0b' }}
      >
        <div className="px-5">
          <AppTop
            app={app}
            quiet="opacity-75"
            name={
              <h1 tabIndex={-1} className="outline-none">
                {app.name}
              </h1>
            }
          />
        </div>
        {app.screenshots.length > 0 && (
          <div className="phone-shots--tint mt-7">
            <Shots app={app} />
          </div>
        )}
      </div>

      <div className="mt-8">
        <AppBody app={app} shots={false} />
      </div>

      <nav aria-label="More apps" className="mt-16 px-5">
        <h2 className={HEADING}>More apps.</h2>
        <ul className="mt-6 grid grid-cols-3 gap-x-4 gap-y-6">
          {others.map((other) => (
            <li key={other.slug} className="min-w-0">
              <Link to={`/apps/${other.slug}`} className="press press--icon block text-center">
                <AppIcon app={other} size={96} className="mx-auto w-full" large />
                <span className="mt-2 block text-[min(clamp(0.6875rem,3.35vw,0.875rem),3.4375vw)] font-semibold tracking-[-0.02em]">{other.name}</span>
              </Link>
            </li>
          ))}
          <li className="min-w-0">
            <Link to="/apps" className="press press--icon block text-center">
              <span className="mx-auto grid aspect-square w-full place-items-center rounded-[22%] bg-ink text-[1.25rem] font-bold tracking-[-0.04em] text-[#f2f0eb]">All</span>
              <span className="mt-2 block text-[min(clamp(0.6875rem,3.35vw,0.875rem),3.4375vw)] font-semibold tracking-[-0.02em]">{countWord(showcaseApps.length)} apps</span>
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  )
}
