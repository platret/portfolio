import type { HTMLAttributes, ReactNode } from 'react'
import { m } from 'framer-motion'
import { MaskedLines } from './MaskedLines'
import { DUR, EASE_OUT } from '../lib/motion'
import { useReducedMotion } from '../hooks/useReducedMotion'

type Props = {
  /** Left side of the label row: the page name or a breadcrumb. */
  left: ReactNode
  /** Right side of the label row: a count, a range of years, a place. */
  right?: ReactNode
  /** The page heading, one string per line. Pages without it render their own h1 inside `children`. */
  title?: string[]
  /** A short paragraph beside the heading from 768 px, under it on phones. */
  lead?: ReactNode
  /** Anything else the opening scene carries (an app's icon and links). Replaces title and lead. */
  children?: ReactNode
  /** A live ground behind everything (a shader that fills its parent). The text lets the pointer through to it. */
  backdrop?: ReactNode
  /** Leaves room at the foot for a dock set across the edge of the orange. */
  dock?: 'bar' | 'icons'
}

const FOOT = { none: 'pb-14 md:pb-[9vh]', bar: 'pb-16 md:pb-24', icons: 'pb-20 md:pb-36' }

/** The size of a page's name. An app's page sets its own, with the icon beside it. */
const HEAD_SIZE = 'text-[clamp(3.4rem,10.5vw,12.5rem)]'
/** Its giant capitals, the hero's face. */
export const HEAD_FACE = 'font-display uppercase leading-[0.82] tracking-[-0.055em] outline-none'
const HEAD_TITLE = `${HEAD_SIZE} ${HEAD_FACE}`

/** The opening scene of every inner page: the hero's orange, a label row, a hairline that draws
 *  from the left and the page name in giant ink capitals. The page below arrives on a Sheet. */
export function PageHead({ left, right, title, lead, children, backdrop, dock }: Props) {
  const reduced = useReducedMotion()

  return (
    <div className={`ground-orange relative ${backdrop ? 'overflow-hidden' : ''}`}>
      {backdrop && <div className="absolute inset-0">{backdrop}</div>}
      <div className={`relative px-5 ${FOOT[dock ?? 'none']} pt-[calc(var(--header-h)+2.5rem)] md:px-12 md:pt-[calc(var(--header-h)+9vh)] ${backdrop ? 'pointer-events-none' : ''}`}>
      <div className="label flex items-end justify-between gap-6 text-ink/80">
        <div>{left}</div>
        {right !== undefined && <div className="text-right">{right}</div>}
      </div>
      <m.div
        aria-hidden="true"
        className="mt-3 h-px origin-left bg-ink/30 md:mt-4"
        initial={reduced ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: DUR.base, ease: EASE_OUT }}
      />
      {children}
      {!children && title && (
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-8 md:mt-[8vh] md:grid-cols-12 md:items-end">
          <MaskedLines as="h1" tabIndex={-1} lines={title} className={`${lead ? 'md:col-span-8' : 'md:col-span-12'} ${HEAD_TITLE}`} />
          {lead && (
            <m.div
              className="md:col-span-4 md:pb-[0.4vw]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: DUR.base, ease: EASE_OUT, delay: 0.3 }}
            >
              {lead}
            </m.div>
          )}
        </div>
      )}
      </div>
    </div>
  )
}

type SheetProps = {
  ground: 'ink' | 'paper'
  /** The ground the sheet is laid over: its colour shows in the rounded corners. */
  over?: 'orange' | 'ink' | 'paper'
  className?: string
  children: ReactNode
} & Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'>

const UNDER = { orange: 'bg-[#ff4a17]', ink: 'bg-ink', paper: 'bg-[#f2f0eb]' }

/** A section that arrives as an object: big rounded top corners over the ground before it. */
export function Sheet({ ground, over = 'orange', className = '', children, ...rest }: SheetProps) {
  return (
    <div className={UNDER[over]}>
      <section {...rest} className={`sheet ground-${ground} ${className}`}>
        {children}
      </section>
    </div>
  )
}
