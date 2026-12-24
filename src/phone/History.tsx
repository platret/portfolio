import { AppStage } from '../components/apps/AppStage'
import { RichText } from '../components/RichText'
import { chapters, history, kindLine, stepId, type HistoryItem } from '../content/history'
import { appBySlug } from '../lib/apps'
import { Link } from '../router/router'
import { NAME, PhoneHead, QUIET, TEXT } from './ui'
import { PAPER, usePageGround } from './usePageGround'

const years = [...new Set(history.map((item) => item.year))]

function Step({ item }: { item: HistoryItem }) {
  const app = item.app ? appBySlug(item.app) : undefined
  return (
    <li id={stepId(item)} className={item.upcoming ? 'rounded-[1.375rem] border-2 border-dashed border-ink/30 p-5' : 'border-t border-ink/15 pt-5'}>
      <p className={`mb-1.5 text-[0.9375rem] ${QUIET}`}>{kindLine(item)}</p>
      <div className="flex items-start justify-between gap-5 max-[16rem]:flex-wrap">
        <h3 className={`text-balance ${NAME}`}>{item.title}</h3>
        {item.figure && (
          <p aria-hidden="true" className="flex-none font-display text-[2.5rem] leading-[0.8] tracking-[-0.06em] text-[#e03c0c]">
            {item.figure}
          </p>
        )}
      </div>
      <p className={`mt-2.5 ${TEXT}`}>
        <RichText text={item.detail} skip={item.app} />
      </p>
      {app && (
        <Link to={`/apps/${app.slug}`} className="press press--big mt-4 block overflow-hidden rounded-[1.375rem]" style={{ backgroundColor: app.card.tint }}>
          <span className="sr-only">Open {app.name}</span>
          <AppStage app={app} first className="h-[57vw] pt-3" />
        </Link>
      )}
      {item.to && (!app || item.to.startsWith('/competitions')) && (
        <Link to={item.to} className="phone-link press mt-3 inline-flex min-h-11 items-center text-[1.0625rem] font-semibold">
          {item.upcoming ? 'The road there' : item.to.startsWith('/competitions') ? 'How it went' : 'See the app'}
          <span className="sr-only">: {item.title}</span>
        </Link>
      )}
    </li>
  )
}

/** The history as one read: a year, what it was about, and what happened in it. */
export default function History() {
  usePageGround(PAPER)
  return (
    <div className="phone ground-paper pb-14">
      <PhoneHead title="Where it" quiet="has gone.">
        <p>From the first lines of HTML to an apprenticeship, a startup and a national final.</p>
      </PhoneHead>
      <div className="mt-12 space-y-16 px-5">
        {years.map((year) => (
          <section key={year} id={year} aria-labelledby={`year-${year}`}>
            <h2 id={`year-${year}`} className="font-display text-[clamp(5rem,27vw,7.5rem)] leading-[0.8] tracking-[-0.07em]">
              {year}
            </h2>
            <p className={`mt-4 text-[1.0625rem] ${QUIET}`}>{chapters[year]}</p>
            <ol className="mt-6 space-y-8">
              {history
                .filter((item) => item.year === year)
                .map((item) => (
                  <Step key={item.title} item={item} />
                ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  )
}
