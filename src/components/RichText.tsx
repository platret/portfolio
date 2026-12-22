import type { ReactNode } from 'react'
import { m } from 'framer-motion'
import type { Sign } from '../content/marks'
import { useIntroOpen } from '../lib/intro'
import { withSigns, type Token } from '../lib/signs'
import { Link } from '../router/router'
import { Bubble } from './Bubble'

const POP = { type: 'spring', duration: 0.55, bounce: 0.4 } as const

/** A picture in the line. It pops up once, when its line is reached; its place is kept from the start.
 *  Under the intro it waits, and pops when the cover opens. */
export function Pop({ children, order = 0 }: { children: ReactNode; order?: number }) {
  const open = useIntroOpen()
  return (
    <m.span
      key={String(open)}
      aria-hidden="true"
      className="bubble-pop"
      initial={{ opacity: 0, scale: 0.5 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ ...POP, delay: order * 0.06 }}
    >
      {children}
    </m.span>
  )
}

/** A word with its picture behind it, kept on one line. The name of an app is a link to it,
 *  except where the text already stands in a link (`links` off). */
function Word({ word, sign, after, order, links }: { word: string; sign: Sign; after: string; order: number; links: boolean }) {
  const inside = (
    <>
      {word}
      <Pop order={order}>
        <Bubble sign={sign} />
      </Pop>
    </>
  )
  return (
    <span className="bubble-word">
      {links && 'app' in sign ? <Link to={`/apps/${sign.app}`}>{inside}</Link> : inside}
      {after}
    </span>
  )
}

function render(tokens: Token[], links = true) {
  let order = 0
  return tokens.map((token, i) => (typeof token === 'string' ? token : <Word key={i} {...token} order={order++} links={links} />))
}

/** Running text with the logos of the things it names: 'React' is followed by the React logo.
 *  Which words have one is in content/marks.ts. */
export function RichText({ text, skip, links }: { text: string; skip?: string; links?: boolean }) {
  return <>{render(withSigns([text], skip)[0], links)}</>
}

/** Paragraphs that belong together: a picture shows at its first mention in all of them. */
export function RichParagraphs({ texts, skip, className }: { texts: string[]; skip?: string; className?: string }) {
  return withSigns(texts, skip).map((tokens, i) => (
    <p key={i} className={className}>
      {render(tokens)}
    </p>
  ))
}
