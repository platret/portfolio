import type { CSSProperties } from 'react'
import { m } from 'framer-motion'
import { Globe } from '../components/globe/Globe'
import { TravelKm } from '../components/globe/TravelKm'
import { COUNTS, isSymbol, ROWS, useTravel } from '../components/globe/useTravel'
import '../components/globe/travel.css'
import { travelText } from '../content/travel'
import { DUR, EASE_OUT } from '../lib/motion'

/** The About page's section heading (the same string as in src/pages/About.tsx). */
const H2 = 'font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]'

/** The index stands in two columns: the first takes the odd row. */
const PER_COLUMN = Math.ceil(ROWS.length / 2)

/** The entrance of the globe. Everything there is to read stands still. */
const enter = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -10% 0px' },
  transition: { duration: DUR.slow, ease: EASE_OUT },
} as const

/**
 * Where I've been: the list of places on the left, the globe on the right. Lies on a paper ground.
 * From 1024 px they stand side by side, below that the globe sits above the list.
 * The list is complete without the globe (no WebGL, or before it has loaded); see useTravel for
 * how the two mark each other and for the keys.
 */
export function Travel() {
  const { globe, map, pressed, onMark, onKeyDown, row } = useTravel(PER_COLUMN)

  return (
    <section id="travel" aria-labelledby="travel-title" className="mt-20 md:mt-[14vh]">
      <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-y-0">
        <div className="lg:col-span-6 xl:col-span-5">
          <p className="label text-ink/60">{travelText.label}</p>
          <h2 id="travel-title" className={`mt-5 ${H2}`}>
            <span className="tabular-nums">{COUNTS.countries}</span> {travelText.heading[0]}
            <br />
            <span className="text-ink/45">{travelText.heading[1]}</span>
          </h2>
          <p className="mt-8 max-w-[24ch] text-pretty font-sans text-[clamp(1.3rem,1.9vw,1.9rem)] font-medium leading-[1.2] tracking-[-0.02em] md:mt-10">
            {travelText.lead[0]} <span className="text-ink/60">{travelText.lead[1]}</span>
          </p>
        </div>

        <m.div
          ref={map}
          {...enter}
          className="travel-map w-[min(100%,78svh)] justify-self-center lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:col-span-6 lg:col-start-7 lg:row-span-2 lg:row-start-1 lg:self-end lg:justify-self-end xl:col-span-7 xl:col-start-6 xl:self-start"
        >
          <Globe ref={globe} tag="desktop" pressed={pressed} onMark={onMark} />
          <div className="travel-foot label mt-4 text-ink/60">
            <ul className="travel-key" aria-label="Key">
              <li>
                <i data-kind="home" aria-hidden="true" />
                {travelText.key.home}
              </li>
              <li>
                <i data-kind="visited" aria-hidden="true" />
                {travelText.key.visited}
              </li>
              <li>
                <i data-kind="symbol" aria-hidden="true" />
                {travelText.key.symbol}
              </li>
            </ul>
            <p className="travel-hint" aria-hidden="true">
              {travelText.hint}
            </p>
          </div>
        </m.div>

        <div className="travel-index lg:col-span-6 lg:row-start-2 lg:mt-12 lg:self-end xl:col-span-5">
          <p className="travel-head label flex justify-between gap-4 pb-2.5 text-ink/60">
            <span className="tabular-nums">
              {COUNTS.countries} countries, {COUNTS.regions} regions
            </span>
            <span>{travelText.distance}</span>
          </p>
          {/* role="list": Safari drops the list when its markers are styled away. */}
          <ul role="list" aria-label="Places, nearest first" className="travel-rows" style={{ '--rows': PER_COLUMN } as CSSProperties} onKeyDown={onKeyDown}>
            {ROWS.map((item, index) => {
              const { place } = item
              const home = place.status === 'home'
              // The last row of each column closes it with a rule.
              const closes = index % PER_COLUMN === PER_COLUMN - 1 || index === ROWS.length - 1
              return (
                <li key={place.iso} data-end={closes ? '' : undefined}>
                  <button {...row(item)} className="travel-row" data-home={home ? '' : undefined}>
                    <span aria-hidden="true" className="travel-row__code">{place.iso}</span>
                    <span className="travel-row__name">
                      {place.name}
                      {isSymbol(place.iso) && <i className="travel-row__symbol" />}
                      {place.of && (
                        <>
                          <span className="sr-only">, </span>
                          <span className="travel-row__of">{place.of}</span>
                        </>
                      )}
                    </span>
                    <TravelKm row={item} className="travel-row__km" home={travelText.home} />
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="travel-keys label" aria-hidden="true">
            Arrow keys move. Enter marks. Esc releases.
          </p>
        </div>
      </div>
    </section>
  )
}
