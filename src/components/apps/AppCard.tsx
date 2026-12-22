import { KIND_LABEL, type App } from '../../content/apps'
import { Link } from '../../router/router'
import { Arrow } from '../Arrow'
import { RichText } from '../RichText'
import { AppIcon } from './AppIcon'
import { AppStage } from './AppStage'

const PILL =
  'relative z-10 inline-flex min-h-11 items-center gap-2 rounded-full border border-current/25 px-4 text-[0.9rem] font-medium transition-[background-color,border-color] duration-300 hover:border-current/60 hover:bg-current/10'

/** One app as a big card in the app's own colour, with its real screens. The whole card opens the app's page;
 *  the pills go straight to the download or the website. */
export function AppCard({ app, wide, eager }: { app: App; wide: boolean; eager: boolean }) {
  return (
    <li
      className={`app-card group relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] font-sans ${wide ? 'app-card--wide' : ''}`}
      style={{ backgroundColor: app.card.tint, color: app.card.light ? '#ffffff' : '#0b0b0b' }}
    >
      <div className="p-5 pb-0 md:p-8 md:pb-0">
        <div className="flex items-start gap-4">
          <AppIcon app={app} size={72} className="w-14 md:w-[4.5rem]" eager={eager} />
          <div className="min-w-0 flex-1 pt-0.5 md:pt-1.5">
            <h3 className="text-[1.75rem] font-bold leading-none tracking-[-0.045em] md:text-[2.4rem]">
              {/* The link's ::after covers the card, so the card is one target with one name. */}
              <Link to={`/apps/${app.slug}`} className="app-card__link">
                {app.name}
              </Link>
            </h3>
            <p className="mt-1.5 text-[0.9rem] opacity-75 md:text-[0.95rem]">{KIND_LABEL[app.kind]}</p>
          </div>
          <span
            aria-hidden="true"
            className="grid h-11 w-11 flex-none place-items-center rounded-full bg-current/10 transition-transform duration-500 ease-out-expo group-hover:-rotate-45"
          >
            <Arrow className="h-5 w-5" />
          </span>
        </div>

        <p className="mt-5 max-w-[34ch] text-pretty text-[1.1rem] leading-[1.35] tracking-[-0.01em] md:mt-6 md:text-[1.3rem]">
          <RichText text={app.tagline} skip={app.slug} links={false} />
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {app.installUrl && (
            <a href={app.installUrl} target="_blank" rel="noreferrer" className={PILL}>
              Download<span className="sr-only"> {app.name}</span>
              <Arrow to="down" />
            </a>
          )}
          {app.liveUrl && (
            <a href={app.liveUrl} target="_blank" rel="noreferrer" className={PILL}>
              Website<span className="sr-only"> of {app.name}</span>
              <Arrow to="out" />
            </a>
          )}
        </div>
        <p className="mt-4 text-[0.9rem] opacity-75">{app.status}</p>
      </div>

      <AppStage app={app} live className="mt-7 h-[15rem] md:mt-9 md:h-[clamp(17rem,27vw,27rem)]" />
    </li>
  )
}
