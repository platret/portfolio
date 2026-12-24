import { Globe } from '../components/globe/Globe'
import { TravelKm } from '../components/globe/TravelKm'
import { COUNTS, isSymbol, ROWS, useTravel } from '../components/globe/useTravel'
import '../components/globe/travel.css'
import { travelText } from '../content/travel'
import { HEADING, QUIET, TEXT } from './ui'

/**
 * Where I've been, on the phone: the globe runs off both sides of the screen, the places are
 * pills under it. One face, no mono; the kilometres stand quietly after each name, and the line
 * above the pills says once what they are. See useTravel for how pills and globe mark each other, and for
 * how a tap on a pill brings the globe back into view.
 */
export function Travel() {
  const { globe, map, pressed, onMark, onKeyDown, row } = useTravel()

  return (
    <section id="travel" aria-labelledby="travel-title" className="mt-20">
      <p className={`text-[0.9375rem] ${QUIET}`}>{travelText.label}</p>
      <h2 id="travel-title" className={`mt-2 ${HEADING}`}>
        <span className="tabular-nums">{COUNTS.countries}</span> {travelText.heading[0]}
        <span className="block text-ink/45">{travelText.heading[1]}</span>
      </h2>
      <p className={`mt-5 ${TEXT}`}>
        {travelText.lead[0]} <span className={QUIET}>{travelText.lead[1]}</span>
      </p>

      <div ref={map} className="travel-map mt-6">
        <div className="travel-bleed">
          <Globe ref={globe} tag="phone" pressed={pressed} onMark={onMark} />
        </div>
        <div className={`travel-foot mt-4 text-[0.9375rem] ${QUIET}`}>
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
      </div>

      <p className={`mt-9 text-[0.9375rem] tabular-nums ${QUIET}`}>
        {COUNTS.countries} countries, {COUNTS.regions} regions.
        <br />
        Nearest first, in {travelText.distance}.
      </p>
      {/* role="list": Safari drops the list when its markers are styled away. */}
      <ul role="list" aria-label="Places, nearest first" className="travel-pills mt-3" onKeyDown={onKeyDown}>
        {ROWS.map((item) => {
          const { place } = item
          const home = place.status === 'home'
          return (
            <li key={place.iso}>
              <button {...row(item)} className="travel-pill press" data-home={home ? '' : undefined}>
                {place.name}
                {isSymbol(place.iso) && <i className="travel-row__symbol" />}
                {place.of && (
                  <>
                    <span className="sr-only">, </span>
                    <span className="travel-pill__of">{place.of}</span>
                  </>
                )}
                <TravelKm row={item} className="travel-pill__km" home={travelText.home.toLowerCase()} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
