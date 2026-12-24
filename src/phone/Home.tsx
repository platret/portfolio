import { useEffect } from 'react'
import { AppIcon } from '../components/apps/AppIcon'
import { PortraitBubble, StackBubble, ZurichButton } from '../components/Bubble'
import { Pop, RichText } from '../components/RichText'
import { apps } from '../content/apps'
import type { Sign } from '../content/marks'
import { ownSet, SIZES } from '../content/pictures'
import { site } from '../content/site'
import { countWord, showcaseApps } from '../lib/apps'
import { asset } from '../lib/paths'
import { Link, prefetch } from '../router/router'
import { AppEntry } from './AppEntry'
import { Results } from './Results'
import { HEADING, PageButton, QUIET, TEXT } from './ui'
import { ORANGE, usePageGround } from './usePageGround'

/** Shown with their picture; the others follow as short rows. */
const BIG = 3
const STACK: Sign[] = [{ mark: 'react' }, { mark: 'swift' }, { mark: 'java' }]
const [CARE] = site.about.text.split(/(?<=\.)\s+/)

/** The first screen: the name, one sentence with small pictures in it, and every app one tap away. */
function PhoneHero() {
  return (
    <section aria-label="Intro" className="phone-hero">
      <h1 tabIndex={-1} className="outline-none">
        <span className="sr-only">{site.name}, full-stack developer in Zurich</span>
        <img
          sizes={SIZES.name}
          srcSet={ownSet('images/name.webp', asset)}
          src={asset('images/name.webp')}
          alt=""
          width={1200}
          height={442}
          fetchPriority="high"
          className="phone-hero__name"
        />
      </h1>

      <div className="px-5">
        <p className="phone-hero__line">
          <span className="bubble-word">
            I’m Alex
            <Link to="/about" aria-label="About Alex" className="hit">
              <Pop>
                <PortraitBubble />
              </Pop>
            </Link>
            ,
          </span>{' '}
          a <span className="bubble-word">full-stack</span>{' '}
          <span className="bubble-word">
            developer
            <Pop order={1}>
              <StackBubble signs={STACK} />
            </Pop>
          </span>{' '}
          in{' '}
          <span className="bubble-word">
            Zurich
            <ZurichButton />.
          </span>
        </p>
        <p className="mt-4 max-w-[32ch] text-pretty text-[1.0625rem] font-medium leading-[1.4] tracking-[-0.015em]">
          I build iPhone apps, Mac apps, web apps and developer tools. Apprentice at UBS by day.
        </p>
      </div>

      <nav aria-label="Apps" className="px-5">
        <ul className="grid gap-2" style={{ gridTemplateColumns: `repeat(${showcaseApps.length}, minmax(0, 1fr))` }}>
          {showcaseApps.map((app) => (
            <li key={app.slug}>
              <Link to={`/apps/${app.slug}`} className="press press--icon block">
                <AppIcon app={app} size={96} className="w-full" eager />
                <span className="sr-only">{app.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  )
}

export default function Home() {
  usePageGround(ORANGE)

  // The apps are the likeliest next step: fetch their page once the browser is idle.
  useEffect(() => {
    const timer = window.setTimeout(() => prefetch('/apps'), 1500)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="phone bg-[#ff4a17]">
      <PhoneHero />

      <div className="sheet ground-paper px-4 pb-14 pt-8">
        <section aria-labelledby="home-apps">
          <h2 id="home-apps" className={`px-1 ${HEADING}`}>
            {countWord(apps.length)} apps.
          </h2>
          <ul className="mt-7 space-y-12">
            {showcaseApps.slice(0, BIG).map((app) => (
              <li key={app.slug}>
                <AppEntry app={app} />
              </li>
            ))}
          </ul>
          <ul className="mt-12">
            {showcaseApps.slice(BIG).map((app) => (
              <li key={app.slug} className="border-t border-ink/15">
                <Link to={`/apps/${app.slug}`} className="press press--big flex items-center gap-3.5 px-1 py-4">
                  <AppIcon app={app} size={56} className="w-[3.25rem]" />
                  <span className="min-w-0">
                    <span className="block text-[1.1875rem] font-bold leading-[1.2] tracking-[-0.035em]">{app.name}</span>
                    <span className={`mt-0.5 block text-pretty text-[0.9375rem] leading-[1.35] ${QUIET}`}>{app.tagline}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="home-results" className="mt-20 px-1">
          <h2 id="home-results" className={`mb-7 ${HEADING}`}>
            Built against
            <span className="block text-ink/45">the clock.</span>
          </h2>
          <Results />
        </section>

        <section aria-labelledby="home-about" className="mt-16 px-1">
          <h2 id="home-about" className="sr-only">
            About
          </h2>
          <div className="flex items-start gap-4">
            <img
              sizes="33vw"
              srcSet={ownSet(site.portrait.src, asset)}
              src={asset(site.portrait.src)}
              alt={site.portrait.alt}
              width={800}
              height={1000}
              loading="lazy"
              className="aspect-[4/5] w-[36%] flex-none rounded-[1.25rem] object-cover"
            />
            <p className="text-pretty text-[1.1875rem] font-semibold leading-[1.28] tracking-[-0.025em]">{CARE}</p>
          </div>
          <p className={`mt-6 ${TEXT}`}>
            <RichText text="At UBS I do frontend work in React and TypeScript, and backend in Java and Spring Boot. On the side it is SwiftUI, web apps and AI workflows." />
          </p>
          <div className="mt-6">
            <PageButton to="/about">More about me</PageButton>
          </div>
        </section>
      </div>
    </div>
  )
}
