import { lazy, Suspense, type ReactNode } from 'react'
import { AppIcon } from '../components/apps/AppIcon'
import { Film } from '../components/apps/Film'
import { Bubble } from '../components/Bubble'
import { RichParagraphs, RichText } from '../components/RichText'
import { KIND_LABEL, type App } from '../content/apps'
import { competitions } from '../content/competitions'
import { pressPage } from '../content/nav'
import { signOf } from '../lib/signs'
import { Link } from '../router/router'
import { AppButtons } from './AppEntry'
import { Shots } from './Shots'
import { QUIET, TEXT } from './ui'

// Only Tabbit has it. If it cannot be loaded, the page is as it was without it.
const TryTabbit = lazy(() => import('../components/apps/TryTabbit').catch(() => ({ default: () => null })))

const SMALL_HEAD = 'text-[1.375rem] font-bold leading-[1.15] tracking-[-0.04em]'
// Under 16rem, a small phone with larger text, the value goes under its name.
const FACT = 'grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 border-t border-ink/15 py-3.5 text-[1rem] leading-[1.45] max-[16rem]:grid-cols-1'

/** Icon, name and kind side by side. `name` is the heading: an h1 on the page, the dialog's title in the sheet. */
export function AppTop({ app, name, quiet = QUIET }: { app: App; name: ReactNode; quiet?: string }) {
  return (
    <div className="flex items-center gap-4">
      <AppIcon app={app} size={96} className="w-[clamp(4.75rem,24vw,6rem)]" large eager />
      <div className="min-w-0">
        <div className="font-display text-[min(8.8vw,2.35rem)] leading-[1] tracking-[-0.055em]">{name}</div>
        <p className={`mt-1.5 text-[1rem] ${quiet}`}>
          {KIND_LABEL[app.kind]}, {app.year}
        </p>
      </div>
    </div>
  )
}

/** Everything about one app under its name. The same in the sheet and on the app's own page. */
export function AppBody({ app, shots = true }: { app: App; shots?: boolean }) {
  const competition = competitions.find((item) => item.id === app.competition)
  // In the sheet the app's name is an h2 of the page behind it, on its own page it is the h1.
  const Head = shots ? 'h3' : 'h2'

  return (
    <>
      <p className="px-5 text-pretty text-[1.25rem] font-semibold leading-[1.3] tracking-[-0.025em]">{app.tagline}</p>
      <AppButtons app={app} all className="mt-5 px-5" />

      {app.tryLines && (
        <div className="mt-10 px-5">
          {/* From 29rem the first note fits on one line, from 47.05rem the notes stand beside the keys. */}
          <Suspense fallback={<div className="h-[calc(35.9vw+11.45rem)] min-[29rem]:h-[calc(35.9vw+10rem)] min-[47.05rem]:h-[calc(35.9vw+5.85rem)]" />}>
            <TryTabbit lines={app.tryLines} tap />
          </Suspense>
        </div>
      )}

      {shots && app.screenshots.length > 0 && (
        <div className="mt-8">
          <Shots app={app} />
        </div>
      )}

      <div className="px-5">
        {app.film && <Film film={app.film} name={app.name} className="mt-10" />}

        <div className={`mt-10 space-y-4 ${TEXT}`}>
          <RichParagraphs texts={app.description.split('\n\n')} skip={app.slug} />
        </div>

        <Head className={`mt-12 ${SMALL_HEAD}`}>What it does</Head>
        <ul className="mt-4">
          {app.highlights.map((line) => (
            <li key={line} className="border-t border-ink/15 py-3.5 text-pretty text-[1.0625rem] leading-[1.45] tracking-[-0.01em]">
              {line}
            </li>
          ))}
        </ul>

        {app.story && (
          <div className="mt-10 space-y-8">
            <div>
              <Head className={SMALL_HEAD}>What I built</Head>
              <p className={`mt-2.5 ${TEXT}`}>
                <RichText text={app.story.built} skip={app.slug} />
              </p>
            </div>
            <div>
              <Head className={SMALL_HEAD}>One deliberate choice</Head>
              <p className={`mt-2.5 ${TEXT}`}>
                <RichText text={app.story.choice} skip={app.slug} />
              </p>
              {app.story.code && (
                <p className="mt-3.5 text-[1.0625rem] leading-[1.55] tracking-[-0.01em]">
                  <a href={app.story.code.url} target="_blank" rel="noreferrer" className="hit phone-link">
                    {app.story.code.label}
                    <span className="sr-only">, opens in a new tab</span>
                  </a>
                </p>
              )}
            </div>
          </div>
        )}

        <Head className={`mt-12 ${SMALL_HEAD}`}>Built with</Head>
        <StackList items={app.stack} />

        <dl className="mt-10 border-b border-ink/15">
          <div className={FACT}>
            <dt className={QUIET}>Status</dt>
            <dd>{app.status}</dd>
          </div>
          <div className={FACT}>
            <dt className={QUIET}>Runs on</dt>
            <dd>{app.platforms.join(', ')}</dd>
          </div>
          {app.installUrl && app.installLabel && (
            <div className={FACT}>
              <dt className={QUIET}>Install</dt>
              <dd>
                <a href={app.installUrl} target="_blank" rel="noreferrer" className="hit phone-link">
                  {app.installLabel}
                </a>
              </dd>
            </div>
          )}
          {!app.repoUrl && app.isPrivateRepo && (
            <div className={FACT}>
              <dt className={QUIET}>Code</dt>
              <dd>Private repository</dd>
            </div>
          )}
          {app.pages?.map((page) => (
            <div key={page.url} className={FACT}>
              <dt className={QUIET}>{page.label}</dt>
              <dd>
                <a href={page.url} target="_blank" rel="noreferrer" className="hit phone-link">
                  {page.value}
                </a>
              </dd>
            </div>
          ))}
          {app.listings?.map((listing) => (
            <div key={listing.url} className={FACT}>
              <dt className={QUIET}>Listed on</dt>
              <dd>
                <a href={listing.url} target="_blank" rel="noreferrer" className="hit phone-link">
                  {listing.label}
                </a>
              </dd>
            </div>
          ))}
          {app.basedOn && (
            <div className={FACT}>
              <dt className={QUIET}>Based on</dt>
              <dd>
                <a href={app.basedOn.url} target="_blank" rel="noreferrer" className="hit phone-link">
                  {app.basedOn.label}
                </a>
              </dd>
            </div>
          )}
          {competition && (
            <div className={FACT}>
              <dt className={QUIET}>Built for</dt>
              <dd>
                <Link to={`/competitions#${competition.id}`} className="hit phone-link">
                  {competition.name}
                </Link>
              </dd>
            </div>
          )}
          <div className={FACT}>
            <dt className={QUIET}>For writers</dt>
            <dd>
              <Link to={`${pressPage.to}#${app.slug}`} className="hit phone-link">
                {pressPage.label}
              </Link>
            </dd>
          </div>
        </dl>
      </div>
    </>
  )
}

/** Names of tools as pills, with the logo of those that have one. */
export function StackList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {items.map((item) => {
        const sign = signOf(item)
        return (
          <li key={item} className={`flex min-h-10 items-center gap-2 rounded-full bg-ink/[0.07] pr-4 text-[1rem] font-medium tracking-[-0.015em] ${sign ? 'pl-2.5' : 'pl-4'}`}>
            {sign && (
              <span aria-hidden="true" className="bubble-list">
                <Bubble sign={sign} />
              </span>
            )}
            {item}
          </li>
        )
      })}
    </ul>
  )
}
