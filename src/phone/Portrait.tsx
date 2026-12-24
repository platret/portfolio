import { useState } from 'react'
import { ownSet, SIZES } from '../content/pictures'
import { site } from '../content/site'
import { asset } from '../lib/paths'

const PICTURES = [
  { file: 'alex', alt: site.portrait.alt, width: 830, height: 1296 },
  { file: 'alex-flowers', alt: 'Alex pulling a face, with a bunch of flowers', width: 842, height: 886 },
  { file: 'alex-zentralhack', alt: 'Alex at ZentralHack 2026, with a name badge', width: 700, height: 1169 },
]

/** Alex cut out and standing in front of an orange card, head above its edge.
 *  A tap sends that picture down behind the card and brings up the next one. */
export function Portrait() {
  const [at, setAt] = useState(0)
  // The two behind the card cannot be seen yet: they wait until the one in front of it is there, or is tapped away.
  const [rest, setRest] = useState(false)
  return (
    <button type="button" aria-label={`${PICTURES[at].alt}. Tap me to see another picture.`} onClick={() => { setRest(true); setAt((i) => (i + 1) % PICTURES.length) }} className="portrait">
      <span className="portrait__card" />
      <span className="portrait__stage">
        {PICTURES.map(({ file, width, height }, i) => (
          <img
            key={file}
            sizes={i === 0 ? SIZES.portrait : undefined}
            srcSet={i === 0 ? ownSet('images/alex.webp', asset) : undefined}
            src={i === 0 || rest ? asset(`images/${file}.webp`) : undefined}
            fetchPriority={i === 0 ? 'high' : undefined}
            onLoad={i === 0 ? () => setRest(true) : undefined}
            onError={i === 0 ? () => setRest(true) : undefined}
            alt=""
            width={width}
            height={height}
            data-on={i === at}
            className={`portrait__${file}`}
          />
        ))}
      </span>
      <span aria-hidden="true" className="portrait__hint">
        Tap me
      </span>
    </button>
  )
}
