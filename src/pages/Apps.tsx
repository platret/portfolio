import { useEffect } from 'react'
import { AppCard } from '../components/apps/AppCard'
import { AppDock } from '../components/apps/AppDock'
import { Breadcrumb } from '../components/Breadcrumb'
import { KindFilter } from '../components/apps/KindFilter'
import { PageHead, Sheet } from '../components/PageHead'
import { apps } from '../content/apps'
import { useFadeOnChange } from '../hooks/useFadeOnChange'
import { appsOf, countWord, shelfById, showcaseApps } from '../lib/apps'
import { navigate, prefetch, useRoute } from '../router/router'

// The first row of cards loads its icons at once, the rest when they scroll near.
const EAGER = 2

/** The apps index: every icon in a dock, then one big card per app, or the cards of one shelf when ?kind= is set. */
export default function Apps() {
  const { search } = useRoute()
  const kind = search.get('kind')
  const current = shelfById(kind)
  const shown = current ? showcaseApps.filter((app) => appsOf(current).includes(app)) : showcaseApps
  const cards = useFadeOnChange<HTMLUListElement>(current?.id)

  // An unknown ?kind= shows everything; the address is corrected to match.
  useEffect(() => {
    if (kind !== null && !current) void navigate('/apps', { replace: true, scroll: false })
  }, [kind, current])

  // An app page is the likeliest next step: fetch its chunk ahead of the click.
  useEffect(() => {
    prefetch(`/apps/${showcaseApps[0].slug}`)
  }, [])

  return (
    <>
      <PageHead
        dock="icons"
        left={
          current ? <Breadcrumb items={[{ label: 'Apps', to: '/apps', replace: true, scroll: false }, { label: current.label }]} /> : 'Apps'
        }
        right={current ? `${shown.length} of ${apps.length}` : apps.length}
        title={[`${countWord(apps.length)} apps.`]}
        lead={
          <p className="max-w-[34ch] text-pretty font-sans text-[1.05rem] leading-[1.45] text-ink md:text-[1.15rem]">
            Some are finished, some are still prototypes. Each one says which. Press an icon to open it.
          </p>
        }
      />

      <div className="relative">
        <AppDock />
        <Sheet ground="paper" aria-labelledby="index-title" className="px-3 pb-16 pt-20 md:px-12 md:pb-[14vh] md:pt-36">
          <div className="flex flex-col gap-5 px-2 md:flex-row md:items-end md:justify-between md:px-0">
            <h2 id="index-title" className="font-display text-[clamp(2.4rem,4.4vw,4.5rem)] leading-[0.9] tracking-[-0.05em]">
              {current ? current.label : 'All of them'}
            </h2>
            <KindFilter current={current} />
          </div>

          <ul ref={cards} className="app-cards mt-7 md:mt-10">
            {shown.map((app, i) => (
              // Wide, narrow, narrow, wide. A last card on its own takes the whole row.
              <AppCard key={app.slug} app={app} wide={i % 4 === 0 || i % 4 === 3} eager={i < EAGER} />
            ))}
          </ul>
        </Sheet>
      </div>
    </>
  )
}
