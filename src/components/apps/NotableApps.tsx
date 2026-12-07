import IndustryHoverList, { type IndustryRow } from '../design/IndustryHoverList'
import { KIND_LABEL, type App } from '../../content/apps'
import { notableApps } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { Link, navigate } from '../../router/router'

/** A portrait picture of an app: its first phone screen, else its first screenshot. */
const picture = (app: App) => asset((app.screenshots.find((shot) => shot.frame === 'phone') ?? app.screenshots[0]).file)

/** The three apps I would show first: Construct Design's Industry hover list. Point at a row
 *  and its screenshot crossfades in; press it to open the app. The open app is also a real link. */
export function NotableApps() {
  const apps = notableApps.filter((app) => app.screenshots.length > 0)
  const rows: IndustryRow[] = apps.map((app) => ({ name: app.name, img: picture(app) }))
  if (apps.length === 0) return null

  return (
    <section aria-labelledby="notable" className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12 md:items-center">
      <div className="md:col-span-5">
        <p className="label text-paper/60">Start here</p>
        <h2 id="notable" className="mt-5 font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]">
          Three to
          <br />
          <span className="text-paper/45">open first.</span>
        </h2>
        <ul className="mt-10 space-y-5">
          {apps.map((app) => (
            <li key={app.slug}>
              <Link to={`/apps/${app.slug}`} className="group block max-w-[44ch]">
                <span className="flex items-baseline gap-3">
                  <span className="text-[1.05rem] font-semibold tracking-[-0.02em] font-sans">{app.name}</span>
                  <span className="label text-paper/50">{KIND_LABEL[app.kind]}</span>
                  <span aria-hidden="true" className="ml-auto text-paper/50 transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5 group-hover:text-paper">→</span>
                </span>
                <span className="mt-1 block text-[0.8rem] leading-[1.7] text-paper/65 md:text-sm">{app.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="notable-list hidden font-sans md:col-span-7 md:block">
        <IndustryHoverList rows={rows} label="Notable" title={['Three apps,', 'start here']} tone="graphite" side="left" sound={false} onPick={(i) => navigate(`/apps/${apps[i].slug}`)} />
      </div>
    </section>
  )
}
