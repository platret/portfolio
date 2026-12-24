import { useRef, type ReactNode } from 'react'
import { Arrow } from '../components/Arrow'
import { PortraitBubble, SignName, StackBubble, ZurichButton } from '../components/Bubble'
import { Pop } from '../components/RichText'
import type { Sign } from '../content/marks'
import { ownSet } from '../content/pictures'
import { site } from '../content/site'
import { useInView } from '../hooks/useInView'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { asset } from '../lib/paths'
import { Link } from '../router/router'

const STACK: Sign[] = [{ mark: 'react' }, { mark: 'swift' }, { mark: 'java' }]
/** The first sentence of the about text is said aloud, the rest follows in a quieter voice. */
const [CARE, ...REST] = site.about.text.split(/(?<=\.)\s+/)

/** The words in the about text that the orange marker is pulled under. */
const PEN = 'how an interface feels'
const [BEFORE_PEN, AFTER_PEN] = CARE.split(PEN)

/** A stroke of the orange marker under a few words. It is drawn once, when the page reaches it;
 *  with reduced motion it is simply there (index.css, .home-mark). */
function Marker({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, '0px 0px -22% 0px')
  return (
    <span ref={ref} className="home-mark" data-on={seen}>
      {children}
    </span>
  )
}

/** Alex cut out in front of an orange card, head above its edge: the door to the About page, where
 *  the same card is tapped through. He comes up from behind the card once, when the page reaches
 *  him. */
function PortraitDoor() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref)
  const reduced = useReducedMotion()
  return (
    <div ref={ref}>
      <Link to="/about" className="home-portrait group">
        <span className="portrait__card" />
        <span className="portrait__stage">
          <img
            sizes="(min-width: 1280px) 17vw, 23vw"
            srcSet={ownSet('images/alex.webp', asset)}
            src={asset('images/alex.webp')}
            alt={site.portrait.alt}
            width={830}
            height={1296}
            loading="lazy"
            decoding="async"
            data-on={seen || reduced}
            className="portrait__alex"
          />
        </span>
        <span className="home-portrait__more">
          More about me
          <Arrow className="h-4 w-4 transition-transform duration-500 ease-out-expo motion-safe:group-hover:translate-x-1" />
        </span>
      </Link>
    </div>
  )
}

/** Who Alex is, the way the phone says it: one sentence with small pictures in it, then his
 *  picture next to what he cares about and what he works with. Paper, laid on the hero's orange. */
export function Statement() {
  return (
    <div className="bg-[#ff4a17]">
      <section aria-labelledby="statement-title" className="sheet ground-paper px-5 pb-16 pt-14 md:px-12 md:pb-[min(10vh,6rem)] md:pt-[min(10vh,6rem)]">
        <h2 id="statement-title" className="sr-only">
          About
        </h2>

        {/* The box is what the sentence is sized by: its second line fills the width at every size. */}
        <div className="home-line-box">
          <p className="home-line font-sans">
            <span className="bubble-word">
              I’m {site.name}
              <Link to="/about" aria-label={`About ${site.name}`} className="hit">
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
        </div>

        <div className="mt-10 grid grid-cols-12 items-start gap-x-8 gap-y-8 border-t border-ink/15 pt-8 md:mt-[min(5vh,3rem)] xl:items-end">
          <div className="col-span-5 md:col-span-4 md:row-span-2 lg:col-span-3 xl:row-span-1">
            <PortraitDoor />
          </div>

          <p className="col-span-12 text-pretty font-sans text-[clamp(1.35rem,2.15vw,2.2rem)] font-medium leading-[1.18] tracking-[-0.025em] md:col-span-8 lg:col-span-9 xl:col-span-6">
            {AFTER_PEN === undefined ? (
              CARE
            ) : (
              <>
                {BEFORE_PEN}
                <Marker>{PEN}</Marker>
                {AFTER_PEN}
              </>
            )}{' '}
            <span className="text-ink/60">{REST.join(' ')}</span>
          </p>

          <dl className="col-span-12 grid grid-cols-2 gap-x-8 gap-y-6 md:col-span-8 md:col-start-5 lg:col-span-9 lg:col-start-4 xl:col-span-3 xl:col-start-auto xl:grid-cols-1">
            {site.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="label text-ink/60">{fact.label}</dt>
                <dd className="mt-3 flex flex-wrap gap-2">
                  {fact.list.map((item) => (
                    <span key={item} className="flex min-h-9 items-center rounded-full border border-ink/20 px-3.5 py-1 text-[0.8rem] text-ink/85">
                      <SignName name={item} />
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  )
}
