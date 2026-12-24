import { useRef } from 'react'
import { useCountUp } from '../hooks/useCountUp'
import { useInView } from '../hooks/useInView'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { RESULTS, type Figure } from '../content/results'
import { Link } from '../router/router'

/** The home page leads with three: the win, the hackathon and the final. */
const FIGURES = RESULTS.filter((figure) => figure.value !== 4)

const GRID = 'grid gap-x-8 py-8 md:grid-cols-12 md:items-end md:py-[4vh]'

function Row({ figure, index, active, instant }: { figure: Figure; index: number; active: boolean; instant: boolean }) {
  const n = useCountUp(figure.value, active, instant)
  const body = (
    <>
      <span className="font-display text-[clamp(5rem,17vw,16rem)] leading-[0.8] tracking-[-0.06em] tabular-nums md:col-span-7" style={{ transitionDelay: `${index * 80}ms` }}>
        {/* With letters after it, the number keeps the places of all its digits from the start, so the letters stay where they are. */}
        {figure.suffix
          ? [...String(n).padStart(String(figure.value).length, '0')].map((digit, i, all) => (
              <span key={i} className={i < all.length - String(n).length ? 'invisible' : undefined}>
                {digit}
              </span>
            ))
          : n}
        <span className="text-[#e03c0c]">{figure.suffix}</span>
      </span>
      <span className="mt-5 block md:col-span-5 md:mt-0 md:pb-[1.2vw]">
        <span className="label flex items-center gap-2 text-ink">
          {figure.caption}
          {figure.to && (
            <span aria-hidden="true" className="transition-transform duration-500 ease-out-expo motion-safe:group-hover:translate-x-1.5">
              →
            </span>
          )}
        </span>
        <span className="mt-2 block max-w-[36ch] text-[0.8rem] leading-[1.7] text-ink/65 md:text-sm">{figure.detail}</span>
      </span>
    </>
  )
  return (
    <li className="border-t border-ink/15">
      {figure.to ? (
        <Link to={figure.to} className={`group -outline-offset-2 ${GRID}`}>
          {body}
        </Link>
      ) : (
        <div className={GRID}>{body}</div>
      )}
    </li>
  )
}

/** Results, few and huge, counted once when they are reached. Lies on a paper ground. */
export function FigureList({ items }: { items: Figure[] }) {
  const ref = useRef<HTMLUListElement>(null)
  const inView = useInView(ref)
  const reduced = useReducedMotion()
  return (
    <ul ref={ref} className="border-b border-ink/15">
      {items.map((figure, i) => (
        <Row key={figure.caption} figure={figure} index={i} active={inView} instant={reduced} />
      ))}
    </ul>
  )
}

/** Three results on the home page, with a way to the rest. */
export function Figures() {
  return (
    <section aria-labelledby="figures-title" className="ground-paper px-5 py-20 md:px-12 md:py-[16vh]">
      <div className="flex items-baseline justify-between">
        <h2 id="figures-title" className="label text-ink/60">
          Competitions
        </h2>
        <Link to="/competitions" className="label inline-flex min-h-11 items-center text-ink/60 transition-colors duration-500 hover:text-ink">
          All results →
        </Link>
      </div>
      <div className="mt-6">
        <FigureList items={FIGURES} />
      </div>
    </section>
  )
}
