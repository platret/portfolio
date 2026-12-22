import { RichText } from '../components/RichText'
import { competitions, ranks } from '../content/competitions'

const regional = competitions[1]
const LAST = Math.max(...ranks.map((rank) => rank.place))

const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`

/** Two placements as two ladders on one scale: every place up to mine, mine filled in. */
export function Ranks() {
  return (
    <article id={regional.id} aria-labelledby={`${regional.id}-title`} className="scroll-mt-[calc(var(--header-h)+5.5rem)] rounded-[1.75rem] bg-white p-5 font-sans md:p-10">
      <div className="flex flex-col gap-2 md:flex-row md:items-baseline md:justify-between">
        <h2 id={`${regional.id}-title`} className="font-display text-[clamp(1.9rem,3.2vw,3.25rem)] leading-[0.95] tracking-[-0.045em]">
          {regional.name}
        </h2>
        <p className="text-[1rem] font-medium text-ink/70">{regional.figure}</p>
      </div>
      <ul className="mt-8 space-y-6 md:mt-12 md:space-y-4">
        {ranks.map((rank) => (
          <li key={rank.where} className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-center lg:gap-x-8">
            <p className="mb-3 text-[1.25rem] font-bold tracking-[-0.03em] lg:mb-0 lg:text-[1.5rem]">
              <RichText text={`${ordinal(rank.place)} in ${rank.where}`} />
            </p>
            <div aria-hidden="true" className="grid gap-1 md:gap-2" style={{ gridTemplateColumns: `repeat(${LAST}, minmax(0, 1fr))` }}>
              {Array.from({ length: rank.place }, (_, i) => {
                const mine = i + 1 === rank.place
                return (
                  <span
                    key={i}
                    className={`grid h-11 place-items-center rounded-full text-[0.8rem] font-bold tabular-nums md:h-14 md:text-[1.15rem] ${mine ? 'bg-[#ff4a17] text-ink' : 'bg-ink/[0.06] text-ink/60'}`}
                  >
                    {i + 1}
                  </span>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
    </article>
  )
}
