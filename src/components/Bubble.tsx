import { useState, type CSSProperties } from 'react'
import { marks, photos, type Mark, type MarkId, type PhotoId, type Sign } from '../content/marks'
import { iconCopy } from '../content/pictures'
import { useClock } from '../hooks/useClock'
import { appBySlug } from '../lib/apps'
import { asset } from '../lib/paths'
import { signOf } from '../lib/signs'

// The small pictures that stand in a line of text, sized in em so they fit any type size.
// They are decoration: the word beside them says the same, so screen readers skip them.

function MarkBubble({ id, lazy = false }: { id: MarkId; lazy?: boolean }) {
  const mark: Mark = marks[id]
  return (
    <span className="bubble" style={{ background: mark.ground }}>
      <img src={asset(`images/marks/${id}.svg`)} alt="" width={48} height={48} loading={lazy ? 'lazy' : undefined} decoding="async" className={mark.ground ? 'size-[76%]' : 'size-full'} />
    </span>
  )
}

function Photo({ id, className }: { id: PhotoId; className?: string }) {
  return <img src={asset(`images/marks/${id}.webp`)} alt="" {...photos[id]} decoding="async" className={className} />
}

/** The picture that goes with a word. `lazy` is for marks far down the page, such as the footer's. */
export function Bubble({ sign, lazy = false }: { sign: Sign; lazy?: boolean }) {
  if ('mark' in sign) return <MarkBubble id={sign.mark} lazy={lazy} />
  if ('app' in sign) {
    const app = appBySlug(sign.app)
    const icon = app && iconCopy(app)
    return icon ? (
      <span className="bubble">
        <img src={asset(icon)} data-margin={app?.iconMargin} alt="" width={96} height={96} loading="lazy" decoding="async" className="size-full object-cover" />
      </span>
    ) : null
  }
  if (sign.photo === 'zurich')
    return (
      <span className="bubble bubble--wide">
        <Photo id="zurich" className="size-full object-cover" />
      </span>
    )
  // A device keeps its own outline, so it has no tile.
  return (
    <span className={`bubble bubble--bare bubble--${sign.photo}`}>
      <Photo id={sign.photo} className="size-full object-contain" />
    </span>
  )
}

/** The name of a tool for a small pill, with its logo in front if it has one. */
export function SignName({ name }: { name: string }) {
  const sign = signOf(name)
  return (
    <span className="sign-name">
      {sign && (
        <span aria-hidden="true" className="sign-name__logo">
          <Bubble sign={sign} />
        </span>
      )}
      {name}
    </span>
  )
}

/** Alex, as a pill, on the sky of the Zurich one. The white line is around him, in the picture, not around the pill. */
export function PortraitBubble() {
  return (
    <span className="bubble bubble--wide bubble--face" style={{ background: '#bcd3ea' }}>
      <img src={asset('images/alex-face.webp')} alt="" width={480} height={283} className="size-full object-cover" />
    </span>
  )
}

/** Three logos on top of each other. They fan out while they are pressed. */
export function StackBubble({ signs }: { signs: Sign[] }) {
  return (
    <span className="bubble-stack">
      {signs.map((sign, i) => (
        <span key={i} style={{ '--i': i - (signs.length - 1) / 2 } as CSSProperties}>
          <Bubble sign={sign} />
        </span>
      ))}
    </span>
  )
}

function Time() {
  return <>{useClock('Europe/Zurich').slice(0, 5)}</>
}

/** The Zurich bubble as a button: a press swaps the view for the time it is there. */
export function ZurichButton() {
  const [clock, setClock] = useState(false)
  return (
    <button type="button" aria-pressed={clock} onClick={() => setClock((on) => !on)} className="bubble bubble--wide bubble--button hit">
      <span className="sr-only">Time in Zurich</span>
      <span aria-hidden="true" className="bubble__face" data-on={!clock}>
        <Photo id="zurich" className="size-full object-cover" />
      </span>
      <span aria-hidden={!clock} className="bubble__face bubble__time" data-on={clock}>
        {clock && <Time />}
      </span>
    </button>
  )
}
