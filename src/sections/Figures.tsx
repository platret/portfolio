import { useRef } from 'react'
import { useCountUp } from '../hooks/useCountUp'
import { useInView } from '../hooks/useInView'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { Link } from '../router/router'

type Figure = { value: number; suffix: string; caption: string; detail: string; to: string }

/** Written as it happened: the same results as content/competitions.ts. */
const FIGURES: Figure[] = [
  { value: 1, suffix: 'st', caption: 'ICT Skills Battle 2026', detail: 'Application Development, won with a Killer Sudoku desktop app.', to: '/competitions#ict-skills-battle' },
  { value: 24, suffix: 'h', caption: 'ZentralHack 2026', detail: 'From idea to a working MVP: ROCHADE, two apps and a solver.', to: '/competitions#zentralhack' },
  { value: 2027, suffix: '', caption: 'National final', detail: 'Qualified for the ICT Skills national final.', to: '/competitions#national-final' },
]

function Row({ figure, index, active, instant }: { figure: Figure; index: number; active: boolean; instant: boolean }) {
  const n = useCountUp(figure.value, active, instant)
  return (
    <li className="border-t border-ink/15">
      <Link to={figure.to} className="group grid gap-x-8 py-8 -outline-offset-2 md:grid-cols-12 md:items-end md:py-[4vh]">
        <span className="font-display text-[clamp(5rem,17vw,16rem)] leading-[0.8] tracking-[-0.06em] tabular-nums md:col-span-7" style={{ transitionDelay: `${index * 80}ms` }}>
          {n}
          <span className="text-[#e03c0c]">{figure.suffix}</span>
        </span>
        <span className="mt-5 block md:col-span-5 md:mt-0 md:pb-[1.2vw]">
          <span className="label flex items-center gap-2 text-ink">
            {figure.caption}
            <span aria-hidden="true" className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5">→</span>
          </span>
          <span className="mt-2 block max-w-[36ch] text-[0.8rem] leading-[1.7] text-ink/65 md:text-sm">{figure.detail}</span>
        </span>
      </Link>
    </li>
  )
}

/** Three results, few and huge, counted once when they are reached. */
export function Figures() {
  const ref = useRef<HTMLUListElement>(null)
  const inView = useInView(ref)
  const reduced = useReducedMotion()

  return (
    <section aria-labelledby="figures-title" className="ground-paper px-5 py-20 md:px-12 md:py-[16vh]">
      <div className="flex items-baseline justify-between">
        <h2 id="figures-title" className="label text-ink/55">Competitions</h2>
        <Link to="/competitions" className="label inline-flex min-h-11 items-center text-ink/55 transition-colors duration-500 hover:text-ink">
          All results →
        </Link>
      </div>
      <ul ref={ref} className="mt-6 border-b border-ink/15">
        {FIGURES.map((figure, i) => (
          <Row key={figure.caption} figure={figure} index={i} active={inView} instant={reduced} />
        ))}
      </ul>
    </section>
  )
}
