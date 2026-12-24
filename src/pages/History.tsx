import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HistoryCard } from '../components/HistoryCard'
import { PageHead, Sheet } from '../components/PageHead'
import { SectionDock } from '../components/SectionDock'
import { chapters, history, stepId, type HistoryItem } from '../content/history'
import { useActiveSection } from '../hooks/useActiveSection'
import { jumpTo, topOf } from '../lib/scroll'
import { Link } from '../router/router'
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

const longest = Math.max(...years.map((year) => stepsOf(year).length))

/** Pixels down the screen at which a step counts as the one being read: a little below the place
 *  a link to it lands (152), and above the row after it, however short the cards. */
const READ_AT = 280

/** The card that opens each row of a year. */
const rowCards = (year: string) => rowsOf(year).map(([first]) => document.getElementById(stepId(first)))

/** Index of the last row that has passed READ_AT, or the year's first row. */
const rowInView = (cards: (HTMLElement | null)[]) =>
  Math.max(0, cards.findLastIndex((card) => card !== null && card.getBoundingClientRect().top <= READ_AT))

/** Ids of the steps being read: every card of the row in view. Read at once, so that a year reached
 *  from below opens on its last step and the mark does not run there from the first. */
function useStepsInView(year: string): string[] {
  const [row, setRow] = useState(() => rowInView(rowCards(year)))

  useEffect(() => {
    const cards = rowCards(year)
    const read = () => setRow(rowInView(cards))
    let observer: IntersectionObserver | undefined
    const watch = () => {
      observer?.disconnect()
      observer = new IntersectionObserver(read, { rootMargin: `1000000px 0px ${READ_AT - window.innerHeight}px 0px` })
      for (const card of cards) if (card) observer.observe(card)
    }
    watch()
    window.addEventListener('resize', watch)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', watch)
    }
  }, [year])

  const rows = rowsOf(year)
  return (rows[row] ?? rows[0]).map(stepId)
}

/** What happened in the year, each a link to its card. A window too short for the longest year's list
 *  shows the number of steps instead, in every year. */
function YearSteps({ year }: { year: string }) {
  const steps = stepsOf(year)
  const reading = useStepsInView(year)
  const list = useRef<HTMLOListElement>(null)
  const [fits, setFits] = useState(true)

  useLayoutEffect(() => {
    const measure = () => {
      const el = list.current
      const stop = el?.closest('.year-stop')
      if (!el || !stop) return
      const above = Number.parseFloat(getComputedStyle(stop).top) + el.getBoundingClientRect().top - stop.getBoundingClientRect().top
      setFits(above + (el.offsetHeight / el.children.length) * longest + 16 <= window.innerHeight)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (list.current) observer.observe(list.current)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <>
      <nav aria-label={`Steps of ${year}`} className={`mt-3 font-sans ${fits ? '' : 'invisible absolute'}`}>
        <ol ref={list}>
          {steps.map((item) => {
            const id = stepId(item)
            return (
              <li key={id}>
                <Link to={`/history#${id}`} replace aria-current={reading.includes(id) ? 'true' : undefined} className="year-step">
                  {item.title}
                </Link>
              </li>
            )
          })}
        </ol>
      </nav>
      {!fits && (
        <p aria-hidden="true" className="mt-1.5 font-sans text-[1rem] text-ink/65">
          {steps.length} {steps.length === 1 ? 'step' : 'steps'}
        </p>
      )}
    </>
  )
}

/** The big year beside the cards. Every year starts with the same three digits,
 *  so only the last one turns, like the wheel of an odometer. */
function YearWheel({ year }: { year: string }) {
  const at = Math.max(0, years.indexOf(year))
  return (
    <div className="year-stop">
      <p aria-hidden="true" className="year-wheel font-display">
        {year.slice(0, 3)}
        <span className="year-wheel__slot">
          <span className="year-wheel__reel" style={{ transform: `translateY(${-at * 0.82}em)` }}>
            {years.map((y) => (
              <span key={y}>{y.slice(3)}</span>
            ))}
          </span>
        </span>
      </p>
      <div key={year} className="year-words">
        <p aria-hidden="true" className="mt-6 font-sans text-[1.5rem] font-bold leading-[1.1] tracking-[-0.035em]">
          {chapters[year]}
        </p>
        <YearSteps year={year} />
      </div>
    </div>
  )
}

/** Opened at an anchor ('/history#2027'), the page is placed before its font is there. The font sets a few
 *  lines shorter and everything below them moves up, so place it once more, unless the reader has scrolled. */
function useAnchorHeld() {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1))
    if (!target) return
    let at = window.scrollY
    const place = () => {
      if (Math.abs(window.scrollY - at) > 1) return
      jumpTo(topOf(target))
      at = window.scrollY
    }
    document.fonts.addEventListener('loadingdone', place)
    return () => document.fonts.removeEventListener('loadingdone', place)
  }, [])
}

/** The history, told once: a dock of years, the year turning on the left, what happened on the right. */
export default function History() {
  const active = useActiveSection(years)
  useAnchorHeld()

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
