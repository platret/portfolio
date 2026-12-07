import { useEffect } from 'react'
import { AppRow } from '../components/apps/AppRow'
import { Breadcrumb } from '../components/Breadcrumb'
import { KindFilter } from '../components/apps/KindFilter'
import { NotableApps } from '../components/apps/NotableApps'
import { PageHead, Sheet } from '../components/PageHead'
import { apps } from '../content/apps'
import { appsOf, orderedApps, shelfById, shelves } from '../lib/apps'
import { navigate, prefetch, useRoute } from '../router/router'

// The first icons on the page load at once, the rest when they scroll near.
const EAGER = 6

const RULE = 'hairline border-t'

/** The apps index. Orange opening, the three notable apps on ink, then every app on paper,
 *  grouped into shelves, or one shelf when ?kind= is set. */
export default function Apps() {
  const { search } = useRoute()
  const kind = search.get('kind')
  const current = shelfById(kind)
  const shown = current ? [current] : shelves
  const eager = new Set((current ? appsOf(current) : orderedApps).slice(0, EAGER).map((app) => app.slug))

  // An unknown ?kind= shows everything; the address is corrected to match.
  useEffect(() => {
    if (kind !== null && !current) void navigate('/apps', { replace: true, scroll: false })
  }, [kind, current])

  // An app page is the likeliest next step: fetch its chunk ahead of the click.
  useEffect(() => {
    prefetch(`/apps/${orderedApps[0].slug}`)
  }, [])

  return (
    <>
      <PageHead
        left={
          current ? <Breadcrumb items={[{ label: 'Apps', to: '/apps', replace: true, scroll: false }, { label: current.label }]} /> : 'Apps'
        }
        right={current ? `${appsOf(current).length} of ${apps.length}` : apps.length}
        title={['Apps,', 'most of', 'them.']}
        lead={
          <p className="max-w-[34ch] text-pretty text-[0.85rem] leading-[1.7] text-ink/80 md:text-sm">
            What I have shipped, prototyped or built over a weekend. Finished and rough sit side by side, and each page says which is which.
          </p>
        }
      />

      {!current && (
        <Sheet ground="ink" over="orange" className="px-5 py-16 md:px-12 md:py-[14vh]">
          <NotableApps />
        </Sheet>
      )}

      <Sheet ground="paper" over={current ? 'orange' : 'ink'} aria-labelledby="index-title" className="px-5 pb-20 pt-14 md:px-12 md:pb-[14vh] md:pt-[12vh]">
        <div className="grid grid-cols-1 gap-y-10 md:grid-cols-12 md:items-end md:gap-x-8">
          <div className="md:col-span-5">
            <p className="label text-ink/60">Index</p>
            <h2 id="index-title" className="mt-5 font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]">
              All of it,
              <br />
              <span className="text-ink/45">by kind.</span>
            </h2>
          </div>
          <div className="md:col-span-7 md:flex md:justify-end">
            <KindFilter current={current} />
          </div>
        </div>

        <div className="mt-14 space-y-[4.5rem] md:mt-[10vh]">
          {shown.map((shelf) => {
            const list = appsOf(shelf)
            const odd = list.length % 2 === 1
            const mixed = new Set(list.map((app) => app.kind)).size > 1
            return (
              <section key={shelf.id} aria-labelledby={`shelf-${shelf.id}`} className="xl:grid xl:grid-cols-[14rem_minmax(0,1fr)]">
                <h3
                  id={`shelf-${shelf.id}`}
                  className="mb-5 flex items-baseline justify-between xl:sticky xl:top-[calc(var(--header-h)+1.5rem)] xl:mb-0 xl:block xl:self-start xl:pt-4"
                >
                  <span className="block font-display text-[clamp(2rem,3.2vw,3.25rem)] leading-none tracking-[-0.045em]">{shelf.label}</span>
                  <span className="label block text-ink/55 xl:mt-3">
                    <span className="sr-only">, </span>
                    {list.length}
                    <span className="sr-only"> apps</span>
                  </span>
                </h3>
                <ul className="shelf grid grid-cols-1 lg:grid-cols-2 lg:gap-x-12">
                  {list.map((app) => (
                    <AppRow key={app.slug} app={app} eager={eager.has(app.slug)} showKind={mixed} />
                  ))}
                  {/* Closing rules. In two columns an odd count leaves the last cell empty:
                      it gets the rule that closes the row above it and nothing underneath. */}
                  {odd && <li aria-hidden="true" className={`${RULE} hidden lg:block`} />}
                  <li aria-hidden="true" className={RULE} />
                  {!odd && <li aria-hidden="true" className={`${RULE} hidden lg:block`} />}
                </ul>
              </section>
            )
          })}
        </div>
      </Sheet>
    </>
  )
}
