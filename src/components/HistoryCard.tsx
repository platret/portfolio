import { m } from 'framer-motion'
import { kindLine, stepId, type HistoryItem } from '../content/history'
import { appBySlug } from '../lib/apps'
import { DUR, EASE_OUT } from '../lib/motion'
import { Link } from '../router/router'
import { AppStage } from './apps/AppStage'
import { Arrow } from './Arrow'
import { RichText } from './RichText'

const LOOK: Record<HistoryItem['kind'], string> = {
  competition: 'bg-[#ff4a17] text-[#0b0b0b]',
  built: 'bg-[#0b0b0b] text-[#f2f0eb]',
  milestone: 'bg-white text-[#0b0b0b]',
}

/** One step of the history. With an app it shows the app's screens, with a result the result itself,
 *  otherwise its words. The whole card is the link when there is more to read. */
export function HistoryCard({ item, wide }: { item: HistoryItem; wide: boolean }) {
  const app = item.app ? appBySlug(item.app) : undefined
  const look = item.upcoming ? 'border-2 border-dashed border-ink/35 text-ink' : LOOK[item.kind]

  return (
    // The place in the list stays put while the card rises into it, so a link to the step lands right.
    <li id={stepId(item)} className={`min-w-0 scroll-mt-[calc(var(--header-h)+5.5rem)] ${wide ? 'sm:col-span-2' : ''}`}>
      <m.div
        className={`group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] font-sans ${look} ${item.to ? 'history-card--link' : ''}`}
        initial={{ y: 36 }}
        whileInView={{ y: 0 }}
        viewport={{ once: true, margin: '0px 0px -6% 0px' }}
        transition={{ duration: DUR.base, ease: EASE_OUT }}
      >
        <div className={`flex flex-1 flex-col p-5 md:p-7 ${app ? 'pb-0 md:pb-0' : ''}`}>
          <div className="flex min-h-10 items-center justify-between gap-4">
            <p className="text-[0.9rem] font-medium opacity-85">{kindLine(item)}</p>
            {item.to && (
              <span aria-hidden="true" className="grid h-10 w-10 flex-none place-items-center rounded-full bg-current/10 transition-transform duration-500 ease-out-expo group-hover:-rotate-45 motion-reduce:transition-none">
                <Arrow className="h-5 w-5" />
              </span>
            )}
          </div>

          {item.figure && !app && (
            <p aria-hidden="true" className="mt-4 font-display text-[clamp(6rem,11vw,10.5rem)] leading-[0.78] tracking-[-0.055em]">
              {item.figure}
            </p>
          )}

          <h3 className={`text-balance font-bold leading-[1.02] tracking-[-0.04em] ${item.figure && !app ? 'mt-7 text-[1.5rem] md:text-[1.75rem]' : 'mt-5 text-[1.75rem] md:text-[2.2rem] lg:max-xl:text-[1.75rem]'}`}>
            {item.to ? (
              <Link to={item.to} className="app-card__link">
                {item.title}
              </Link>
            ) : (
              item.title
            )}
          </h3>
          <p className="mt-3 max-w-[46ch] text-pretty text-[1rem] leading-[1.5] text-current/80">
            <RichText text={item.detail} skip={item.app} links={!item.to} />
          </p>

          {item.words && (
            <ul className="mt-auto flex flex-wrap gap-x-[0.35em] pt-10 font-display text-[clamp(1.9rem,3.6vw,3.6rem)] leading-[0.98] tracking-[-0.055em]">
              {item.words.map((word) => (
                <li key={word}>{word}</li>
              ))}
            </ul>
          )}
        </div>

        {app && (
          <div className="mx-2 mb-2 mt-6 overflow-hidden rounded-[1.25rem] md:mx-3 md:mb-3" style={{ backgroundColor: app.card.tint }}>
            <AppStage app={app} className="h-[13rem] pt-2 md:h-[clamp(14rem,22vw,20rem)]" />
          </div>
        )}
      </m.div>
    </li>
  )
}
