import { RichText } from '../components/RichText'
import { site, type NowItem } from '../content/site'
import { useClock } from '../hooks/useClock'
import { Link } from '../router/router'

/** The time in a zone, ticking. */
export function Clock({ zone, className = '' }: { zone: string; className?: string }) {
  const time = useClock(zone)
  return <span className={`tabular-nums ${className}`}>{time}</span>
}

function NowRow({ item }: { item: NowItem }) {
  const value = (
    <span className="block text-balance font-display text-[clamp(1.5rem,3.2vw,3.2rem)] leading-[1] tracking-[-0.04em]">
      <RichText text={item.value} links={!item.to} />
      {item.clock && (
        <>
          {' '}
          <Clock zone={item.clock} className="text-ink/45" />
        </>
      )}
    </span>
  )
  const grid = 'grid grid-cols-1 gap-y-3 py-6 md:grid-cols-12 md:items-baseline md:gap-x-8 md:py-8'
  return (
    <li className="border-t border-ink/15">
      {item.to ? (
        <Link to={item.to} data-cursor="hover" className={`group -outline-offset-2 ${grid}`}>
          <span className="label text-ink/60 md:col-span-3">{item.label}</span>
          <span className="flex items-baseline justify-between gap-6 md:col-span-9">
            {value}
            <span aria-hidden="true" className="label shrink-0 transition-transform duration-500 ease-out-expo motion-safe:group-hover:translate-x-1.5">
              →
            </span>
          </span>
        </Link>
      ) : (
        <div className={grid}>
          <span className="label text-ink/60 md:col-span-3">{item.label}</span>
          <span className="md:col-span-9">{value}</span>
        </div>
      )}
    </li>
  )
}

/** What is going on this month, as big rows on hairlines. Lies on a paper ground. */
export function NowList() {
  return (
    <ul className="border-b border-ink/15">
      {site.now.map((item) => (
        <NowRow key={item.label} item={item} />
      ))}
    </ul>
  )
}
