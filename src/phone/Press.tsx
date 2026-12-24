import { AppIcon } from '../components/apps/AppIcon'
import { Arrow } from '../components/Arrow'
import { PressApp } from '../components/press/PressApp'
import { PressMaker, PressMark, PressUse } from '../components/press/PressEnds'
import { pressPage } from '../content/nav'
import { showcaseApps } from '../lib/apps'
import { Link } from '../router/router'
import { HEADING, PhoneHead } from './ui'
import { PAPER, usePageGround } from './usePageGround'

/** The press kit on a phone: the same kits, with a grid of icons to jump to one. */
export default function Press() {
  usePageGround(PAPER)

  return (
    <div className="phone ground-paper px-0 pb-14">
      <PhoneHead title={`${pressPage.label}.`}>
        <p>For writing about one of my apps: texts to copy, icons, screenshots and links. Tap an icon to jump to its kit.</p>
      </PhoneHead>
      <div className="px-5">
        <nav id="all-apps" tabIndex={-1} aria-label="Jump to an app" className="mt-8 scroll-mt-8 outline-none">
          <ul className="grid grid-cols-4 gap-x-3 gap-y-5">
            {showcaseApps.map((app) => (
              <li key={app.slug}>
                <Link to={`${pressPage.to}#${app.slug}`} className="press press--icon block text-center">
                  <AppIcon app={app} size={72} className="mx-auto w-[min(100%,4.25rem)]" eager />
                  <span className="mt-1.5 block text-[min(0.8125rem,4.0625vw)] font-semibold tracking-[-0.03em]">{app.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="maker" className="mb-14 mt-14">
          <h2 id="maker" className={`mb-5 ${HEADING}`}>
            Who makes them.
          </h2>
          <PressMaker />
        </section>

        {showcaseApps.map((app) => (
          <PressApp key={app.slug} app={app}>
            {/* One kit is several screens long: the way back to the other icons. */}
            <Link to={`${pressPage.to}#all-apps`} className="press-pill press gap-2 justify-self-start">
              All apps
              <Arrow to="up" />
            </Link>
          </PressApp>
        ))}

        <section aria-labelledby="mark" className="border-t border-ink/20 pt-12">
          <h2 id="mark" className={HEADING}>
            The mark.
          </h2>
          <PressMark />
        </section>
        <section aria-labelledby="use" className="mt-16">
          <h2 id="use" className={HEADING}>
            Using it.
          </h2>
          <PressUse />
        </section>
      </div>
    </div>
  )
}
