import { AppDock } from '../components/apps/AppDock'
import { PageHead, Sheet } from '../components/PageHead'
import { Arrow } from '../components/Arrow'
import { PressApp } from '../components/press/PressApp'
import { PressMaker, PressMark, PressUse } from '../components/press/PressEnds'
import { apps } from '../content/apps'
import { pressPage } from '../content/nav'
import { showcaseApps } from '../lib/apps'
import { Link } from '../router/router'

const H2 = 'font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]'

/** The press kit: for each app the texts to copy and the files to download. The dock jumps to an app. */
export default function Press() {
  return (
    <>
      <PageHead
        dock="icons"
        left={pressPage.label}
        right={`${apps.length} apps`}
        title={['Press kit.']}
        lead={
          <p className="max-w-[34ch] text-pretty font-sans text-[1.05rem] leading-[1.45] text-ink md:text-[1.15rem]">
            For writing about one of my apps: texts to copy, icons, screenshots and links. Press an icon to jump to its kit.
          </p>
        }
      />

      <div className="relative">
        {/* The dock stands half above this line, so the way back stops that much earlier. */}
        <div id="all-apps" tabIndex={-1} className="scroll-mt-[calc(var(--header-h)+6.5rem)]">
          <AppDock to={(slug) => `${pressPage.to}#${slug}`} label="Jump to an app" />
        </div>
        <Sheet ground="paper" aria-label="The apps" className="px-5 pb-[4vh] pt-36 md:px-12">
          <section aria-labelledby="maker" className="grid gap-x-8 gap-y-6 pb-[clamp(3rem,7vw,6rem)] lg:grid-cols-12">
            <h2 id="maker" className="label text-ink/65 lg:col-span-5">
              Who makes them
            </h2>
            <div className="lg:col-span-7">
              <PressMaker />
            </div>
          </section>
          {showcaseApps.map((app) => (
            <PressApp key={app.slug} app={app}>
              {/* The page is many screens long: the way back to the other icons, as on the phone. */}
              <Link to={`${pressPage.to}#all-apps`} data-cursor="hover" className="press-pill tap gap-2 justify-self-start">
                All apps
                <Arrow to="up" />
              </Link>
            </PressApp>
          ))}
        </Sheet>
      </div>

      <Sheet ground="ink" over="paper" aria-label="The mark, and how to use all this" className="px-5 py-16 md:px-12 md:py-[14vh]">
        <div className="grid gap-x-8 gap-y-16 lg:grid-cols-12">
          <section aria-labelledby="mark" className="lg:col-span-6">
            <h2 id="mark" className={H2}>
              The mark.
            </h2>
            <PressMark />
          </section>
          <section aria-labelledby="use" className="lg:col-span-5 lg:col-start-8">
            <h2 id="use" className={H2}>
              Using it.
            </h2>
            <PressUse />
          </section>
        </div>
      </Sheet>
    </>
  )
}
