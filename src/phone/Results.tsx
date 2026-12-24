import { competitions, type Competition } from '../content/competitions'
import { Link } from '../router/router'
import { QUIET } from './ui'

/** The second line under each result. */
const NOTE: Record<Competition['id'], string> = {
  'ict-skills-battle': 'Winner, 2026',
  'regional-championships': 'In Zurich, 2026',
  zentralhack: 'Working MVP, 2026',
  'national-final': 'Qualified',
}
const LABEL: Record<Competition['id'], string> = {
  'ict-skills-battle': 'ICT Skills Battle',
  'regional-championships': 'Regional ICT',
  zentralhack: 'ZentralHack',
  'national-final': 'National final',
}

/** All four results on one screen. Each opens its part of the Competitions page. */
export function Results() {
  return (
    <ul className="grid grid-cols-2 gap-x-4">
      {competitions.map((item) => {
        const [, number, rest] = /^(\d+)(.*)$/.exec(item.short) ?? ['', item.short, '']
        return (
          <li key={item.id} className="border-t border-ink/15">
            <Link to={`/competitions#${item.id}`} className="press press--big block pb-6 pt-4">
              <span className="block font-display text-[clamp(3rem,15.5vw,4.25rem)] leading-[0.9] tracking-[-0.065em]">
                {number}
                <span className="text-[#e03c0c]">{rest}</span>
              </span>
              <span className="mt-2.5 block text-[1.0625rem] font-semibold tracking-[-0.025em]">{LABEL[item.id]}</span>
              <span className={`block text-[0.9375rem] ${QUIET}`}>{NOTE[item.id]}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
