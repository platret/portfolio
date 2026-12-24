import { lazy, Suspense, useState } from 'react'
import { m } from 'framer-motion'
import { AppIcon } from '../components/apps/AppIcon'
import { AppPager } from '../components/apps/AppPager'
import { Film } from '../components/apps/Film'
import { LinkLedger } from '../components/apps/LinkLedger'
import { ShotStrip } from '../components/apps/ShotStrip'
import CopyField from '../components/design/CopyField'
import { Arrow } from '../components/Arrow'
import { Breadcrumb } from '../components/Breadcrumb'
import { SignName } from '../components/Bubble'
import { MaskedLines } from '../components/MaskedLines'
import { HEAD_TITLE, PageHead, Sheet } from '../components/PageHead'
import { RichParagraphs, RichText } from '../components/RichText'
import { KIND_LABEL, type AppShot } from '../content/apps'
import { competitions } from '../content/competitions'
import { pressPage } from '../content/nav'
import { appBySlug, pagesInFacts, shelfOf } from '../lib/apps'
import { DUR, EASE_OUT } from '../lib/motion'
import { iconIsLanding } from '../router/iconTravel'
import { Link } from '../router/router'
import type { Params } from '../router/routes'

const LABEL = 'label text-paper/60'
const FACT = 'hairline grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-6 border-t py-4 text-[0.75rem] md:text-sm'

// Only Tabbit's page has it. If it cannot be loaded, the page is as it was without it.
const TryTabbit = lazy(() => import('../components/apps/TryTabbit').catch(() => ({ default: () => null })))

type Strip = { label: string; shots: AppShot[] }

/** Screenshots split into phones and wide frames, in order of first appearance. */
function strips(shots: AppShot[]): Strip[] {
  const phone = shots.filter((shot) => shot.frame === 'phone')
  const wide = shots.filter((shot) => shot.frame !== 'phone')
  const wideLabel = wide.some((shot) => shot.frame === 'browser') ? 'Browser' : 'Desktop'
  const groups: Strip[] = [
    { label: 'Phone', shots: phone },
    { label: wideLabel, shots: wide },
  ].filter((group) => group.shots.length > 0)
  return shots[0]?.frame === 'phone' ? groups : groups.reverse()
}

/** One app: where to open it, what it looks like, what it does and what it is built with. */
export default function AppDetail({ params }: { params: Params }) {
  // An icon that travels here from a list is already in sight: no entrance of its own.
  const [landing] = useState(iconIsLanding)
  const app = appBySlug(params.slug)
  // The route's valid() has already sent unknown slugs to the Not found page.
  if (!app) return null

  const shelf = shelfOf(app)
  const gallery = strips(app.screenshots)
  const competition = competitions.find((item) => item.id === app.competition)
  // A long name in the usual size is wider than its column, and its mask would cut the end off.
  const nameSize = app.name.length > 9 ? 'md:text-[min(8.4vw,12.5rem)]' : ''
  // With the command the head is taller. It is set closer then, so the film or the line to try still shows on the first screen.
  const close = app.installCommand !== undefined

  return (
    <article aria-labelledby="app-name">
      <PageHead
        left={
          <Breadcrumb
            items={[
              { label: 'Apps', to: '/apps' },
              { label: shelf.label, to: `/apps?kind=${shelf.id}` },
            ]}
          />
        }
        right={app.year}
      >
        <div className={`mt-10 grid grid-cols-1 gap-x-8 gap-y-10 md:mt-[7vh] md:grid-cols-12 md:items-end ${close ? 'xl:mt-[3vh]' : ''}`}>
          <div className="md:col-span-8">
            <m.div initial={landing ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.base, ease: EASE_OUT }}>
              <AppIcon app={app} size={96} className="w-[4.5rem] shadow-[0_24px_40px_-18px_rgba(0,0,0,0.55)] md:w-24" eager place="head" />
            </m.div>
            <MaskedLines as="h1" id="app-name" tabIndex={-1} lines={[app.name]} className={`mt-8 text-balance md:mt-10 ${close ? 'xl:mt-6' : ''} ${HEAD_TITLE} ${nameSize}`} />
            <m.p
              className="mt-6 max-w-[30ch] text-pretty font-display text-[clamp(1.375rem,2.2vw,2.1rem)] leading-[1.1] tracking-[-0.03em] text-ink/75"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: DUR.base, ease: EASE_OUT, delay: 0.3 }}
            >
              {app.tagline}
            </m.p>
            {app.installCommand && (
              // The field is as wide as its command, and a command is read before it is run: only where the whole of it fits.
              <m.div
                className="mt-6 hidden xl:block [&_.cpf]:max-w-full [&_.cpf-btnwrap]:flex-none [&_.cpf-cmd]:min-w-0 [&_.cpf-code]:truncate"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DUR.base, ease: EASE_OUT, delay: 0.3 }}
              >
                <CopyField command={app.installCommand} tone="#ff4a17" label="Copy the Homebrew command" sound={false} autoplay={false} />
              </m.div>
            )}
          </div>
          <m.div className="md:col-span-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.base, ease: EASE_OUT, delay: 0.3 }}>
            <LinkLedger app={app} />
          </m.div>
        </div>
      </PageHead>

      {(gallery.length > 0 || app.film) && (
        <Sheet ground="ink" over="orange" aria-label={app.film ? 'Film and screenshots' : 'Screenshots'} className={`px-5 py-14 md:px-12 md:py-[12vh] ${close ? 'md:pt-[6vh]' : ''}`}>
          {app.tryLines && (
            <div className="mb-16 md:mb-[12vh]">
              <Suspense fallback={<div className="h-[calc(17.6vw+11.675rem)] min-[53.3rem]:h-[calc(17.6vw+7.25rem)]" />}>
                <TryTabbit lines={app.tryLines} download={app.installUrl} />
              </Suspense>
            </div>
          )}
          {app.film && <Film film={app.film} name={app.name} className="mx-auto mb-14 max-w-[72rem] md:mb-20" />}
          <div className="space-y-12 md:space-y-16">
            {gallery.map((group, i) => (
              <ShotStrip key={group.label} app={app} shots={group.shots} label={gallery.length > 1 ? group.label : undefined} priority={i === 0} />
            ))}
          </div>
        </Sheet>
      )}

      <Sheet ground="paper" over={gallery.length > 0 || app.film ? 'ink' : 'orange'} aria-labelledby="about-app" className="px-5 pb-16 pt-14 md:px-12 md:pb-[12vh] md:pt-[12vh]">
        <div className="grid grid-cols-1 gap-x-8 gap-y-16 md:grid-cols-12">
          <div className="md:col-span-6">
            <h2 id="about-app" className="label text-ink/60">
              About {app.name}
            </h2>
            <div className="mt-6 max-w-[58ch] space-y-5 text-[0.95rem] leading-[1.7] text-ink/80 font-sans md:text-[1.05rem]">
              <RichParagraphs texts={app.description.split('\n\n')} skip={app.slug} />
            </div>
            {app.story && (
              // Side by side only where each part still gets a readable line: this column is half the page.
              <dl className="mt-12 grid gap-8 xl:grid-cols-2">
                <div>
                  <dt className="label text-ink">What I built</dt>
                  <dd className="mt-2 text-[0.8rem] leading-[1.75] text-ink/70 md:text-sm">
                    <RichText text={app.story.built} skip={app.slug} />
                  </dd>
                </div>
                <div>
                  <dt className="label text-ink">One deliberate choice</dt>
                  <dd className="mt-2 text-[0.8rem] leading-[1.75] text-ink/70 md:text-sm">
                    <RichText text={app.story.choice} skip={app.slug} />
                    {app.story.code && (
                      <a
                        href={app.story.code.url}
                        target="_blank"
                        rel="noreferrer"
                        data-cursor="hover"
                        className="hit mt-4 flex w-fit items-center whitespace-nowrap gap-1.5 border-b border-ink/40 text-ink transition-[border-color] duration-[600ms] ease-out-expo hover:border-ink"
                      >
                        {app.story.code.label}
                        <Arrow to="out" className="h-3.5 w-3.5" />
                        <span className="sr-only">, opens in a new tab</span>
                      </a>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <div className="md:col-span-5 md:col-start-8">
            <h2 className={`mb-4 ${LABEL}`}>Highlights</h2>
            <ol>
              {app.highlights.map((line, i) => (
                <li key={line} className="hairline grid grid-cols-[2rem_minmax(0,1fr)] border-t py-4 text-[0.8rem] leading-[1.6] md:text-sm">
                  <span className="tabular-nums text-ink/60">{String(i + 1).padStart(2, '0')}</span>
                  {line}
                </li>
              ))}
            </ol>

            <div className="hairline border-t pb-10 pt-6">
              <ul aria-label="Stack" className="flex flex-wrap gap-2">
                {app.stack.map((item) => (
                  <li key={item} className="flex min-h-8 items-center rounded-full bg-ink px-3 py-1 text-[0.75rem] text-[#f2f0eb]">
                    <SignName name={item} />
                  </li>
                ))}
              </ul>
            </div>

            <dl>
              <div className={FACT}>
                <dt className="text-paper/60">Kind</dt>
                <dd className="text-right">{KIND_LABEL[app.kind]}</dd>
              </div>
              <div className={FACT}>
                <dt className="text-paper/60">{app.platforms.length === 1 ? 'Platform' : 'Platforms'}</dt>
                <dd className="text-balance text-right">{app.platforms.join(' / ')}</dd>
              </div>
              {app.pages?.map((page) => (
                <div key={page.url} className={`${FACT} ${pagesInFacts(app)}`}>
                  <dt className="text-paper/60">{page.label}</dt>
                  <dd className="text-right">
                    <a
                      href={page.url}
                      target="_blank"
                      rel="noreferrer"
                      data-cursor="hover"
                      className="border-b border-paper/40 transition-[color,border-color] duration-[600ms] ease-out-expo hover:border-paper"
                    >
                      {page.value}
                      <span className="sr-only">, opens in a new tab</span>
                    </a>
                  </dd>
                </div>
              ))}
              {competition && (
                <div className={FACT}>
                  <dt className="text-paper/60">Built for</dt>
                  <dd className="text-right">
                    <Link
                      to={`/competitions#${competition.id}`}
                      data-cursor="hover"
                      className="border-b border-paper/40 transition-[color,border-color] duration-[600ms] ease-out-expo hover:border-paper"
                    >
                      {competition.name}
                    </Link>
                  </dd>
                </div>
              )}
              <div className={FACT}>
                <dt className="text-paper/60">For writers</dt>
                <dd className="text-right">
                  <Link
                    to={`${pressPage.to}#${app.slug}`}
                    data-cursor="hover"
                    className="border-b border-paper/40 transition-[color,border-color] duration-[600ms] ease-out-expo hover:border-paper"
                  >
                    {pressPage.label}
                  </Link>
                </dd>
              </div>
            </dl>
            <div aria-hidden="true" className="hairline border-t" />
          </div>
        </div>
      </Sheet>

      <Sheet ground="ink" over="paper" aria-label="More apps" className="px-5 pb-10 pt-12 md:px-12 md:pb-[6vh] md:pt-[8vh]">
        <AppPager key={app.slug} slug={app.slug} />
      </Sheet>
    </article>
  )
}
