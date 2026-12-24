import { HistoryCard } from '../components/HistoryCard'
import { PageHead, Sheet } from '../components/PageHead'
import { SectionDock } from '../components/SectionDock'
import { chapters, history, type HistoryItem } from '../content/history'
import { useActiveSection } from '../hooks/useActiveSection'
import './history.css'

const years = [...new Set(history.map((item) => item.year))]
const dock = years.map((year) => ({ id: year, figure: year }))
const stepsOf = (year: string) => history.filter((item) => item.year === year)

/** A step with an app's screens has a row to itself, the others stand two by two.
 *  One left over without a neighbour gets the whole row too. */
function rowsOf(year: string) {
  const rows: HistoryItem[][] = []
  for (const item of stepsOf(year)) {
    const last = rows.at(-1)
    if (!item.app && last?.length === 1 && !last[0].app) last.push(item)
    else rows.push([item])
  }
  return rows
}

/** The big year beside the cards. Every year starts with the same three digits,
 *  so only the last one turns, like the wheel of an odometer. */
function YearWheel({ year }: { year: string }) {
  const at = Math.max(0, years.indexOf(year))
  const count = stepsOf(year).length
  return (
    <div aria-hidden="true" className="year-stop">
      <p className="year-wheel font-display">
        {year.slice(0, 3)}
        <span className="year-wheel__slot">
          <span className="year-wheel__reel" style={{ transform: `translateY(${-at * 0.82}em)` }}>
            {years.map((y) => (
              <span key={y}>{y.slice(3)}</span>
            ))}
          </span>
        </span>
      </p>
      <p className="mt-6 font-sans text-[1.5rem] font-bold leading-[1.1] tracking-[-0.035em]">{chapters[year]}</p>
      <p className="mt-1.5 font-sans text-[1rem] text-ink/65">
        {count} {count === 1 ? 'step' : 'steps'}
      </p>
    </div>
  )
}

/** The history, told once: a dock of years, the year turning on the left, what happened on the right. */
export default function History() {
  const active = useActiveSection(years)

  return (
    <>
      <PageHead
        dock="bar"
        left="History"
        right={`${years[0]} – ${years[years.length - 1]}`}
        title={['Where it', 'has gone.']}
        lead={
          <p className="max-w-[34ch] text-pretty font-sans text-[1.05rem] leading-[1.45] text-ink md:text-[1.15rem]">
            From the first lines of HTML to an apprenticeship, a startup and a national final. Pick a year or scroll through.
          </p>
        }
      />

      <div className="history relative">
        <div className="history__dock">
          <SectionDock label="Years" page="/history" items={dock} active={active} align="start" />
        </div>
        <Sheet ground="paper" aria-label="Timeline" className="history__sheet px-3 pt-16 md:px-12 md:pt-28">
          <div className="lg:grid lg:grid-cols-12 lg:gap-x-8">
            <div className="history__years hidden lg:col-span-5 lg:block">
              <YearWheel year={active ?? years[0]} />
            </div>
            <div className="space-y-16 lg:col-span-7 lg:space-y-5">
              {years.map((year) => (
                <section key={year} id={year} aria-labelledby={`year-${year}`} className="history__year scroll-mt-[calc(var(--header-h)+5.5rem)]">
                  <div className="mb-5 px-2 lg:sr-only">
                    <h2 id={`year-${year}`} className="font-display text-[clamp(5.5rem,30vw,12rem)] leading-[0.8] tracking-[-0.07em]">
                      {year}
                    </h2>
                    <p className="mt-4 font-sans text-[1.25rem] font-bold tracking-[-0.03em]">{chapters[year]}</p>
                  </div>
                  <ol className="grid gap-3 sm:grid-cols-2 md:gap-5">
                    {rowsOf(year).flatMap((row) => row.map((item) => <HistoryCard key={item.title} item={item} wide={row.length === 1} />))}
                  </ol>
                </section>
              ))}
            </div>
          </div>
        </Sheet>
      </div>
    </>
  )
}
