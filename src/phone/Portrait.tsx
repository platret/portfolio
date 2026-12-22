import { useState } from 'react'
import { site } from '../content/site'
import { asset } from '../lib/paths'

/** Alex cut out and standing in front of an orange card, head above its edge.
 *  A tap sends that picture down behind the card and brings up the one from the lift. */
export function Portrait() {
  const [flowers, setFlowers] = useState(false)
  return (
    <button type="button" aria-pressed={flowers} aria-label={`${site.portrait.alt}. Show another picture.`} onClick={() => setFlowers((on) => !on)} className="portrait">
      <span className="portrait__card" />
      <span className="portrait__stage">
        <img src={asset('images/alex.webp')} alt={site.portrait.alt} width={810} height={1300} data-on={!flowers} className="portrait__alex" />
        <img src={asset('images/alex-flowers.webp')} alt="" width={842} height={886} data-on={flowers} className="portrait__flowers" />
      </span>
      <span aria-hidden="true" className="portrait__hint">
        Tap me
      </span>
    </button>
  )
}
