import { AppIcon } from '../components/apps/AppIcon'
import { AppStage } from '../components/apps/AppStage'
import { RichText } from '../components/RichText'
import { KIND_LABEL, type App } from '../content/apps'
import { SIZES } from '../content/pictures'
import { Link } from '../router/router'
import { NAME, OutButton, QUIET, TEXT } from './ui'

/** One app in a list, always the same way: its picture, its icon and name, one line, its buttons.
 *  The picture and the name open the app's sheet. `eager` is for the one on the first screen, `level` the name's rank among the headings around it. */
export function AppEntry({ app, eager = false, level = 3 }: { app: App; eager?: boolean; level?: 2 | 3 }) {
  return (
    <article>
      <Link to={`/apps/${app.slug}`} className="press press--big group block">
        <span className="block overflow-hidden rounded-[1.375rem]" style={{ backgroundColor: app.card.tint }}>
          <AppStage app={app} first eager={eager ? SIZES.wideShot : undefined} className="h-[57vw] pt-3" />
        </span>
        <span className="mt-4 flex items-center gap-3.5 px-1">
          <AppIcon app={app} size={56} className="w-[3.25rem]" />
          <span className="min-w-0">
            <span role="heading" aria-level={level} className={`block ${NAME}`}>
              {app.name}
            </span>
            <span className={`mt-0.5 block text-[0.9375rem] ${QUIET}`}>{KIND_LABEL[app.kind]}</span>
          </span>
        </span>
      </Link>
      <p className={`mt-3 px-1 ${TEXT}`}>
        <RichText text={app.tagline} skip={app.slug} />
      </p>
      <AppButtons app={app} className="mt-4 px-1" />
    </article>
  )
}

/** Download, demo, website and code, as far as the app has them. `all` adds the code when there are two others already. */
export function AppButtons({ app, all = false, className = '' }: { app: App; all?: boolean; className?: string }) {
  const demo = app.pages?.find((page) => page.demo)
  const links = [
    app.installUrl && { label: 'Download', href: app.installUrl },
    demo && { label: 'Try the demo', href: demo.url },
    app.liveUrl && { label: 'Website', href: app.liveUrl },
    app.repoUrl && { label: 'Code', href: app.repoUrl },
  ].filter((link): link is { label: string; href: string } => Boolean(link))

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {(all ? links : links.slice(0, 2)).map((link, i) => (
        <OutButton key={link.label} href={link.href} look={i === 0 ? 'solid' : 'line'}>
          {link.label}
          <span className="sr-only">, {app.name}</span>
        </OutButton>
      ))}
    </div>
  )
}
