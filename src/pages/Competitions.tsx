import { AppStage } from '../components/apps/AppStage'
import { Arrow } from '../components/Arrow'
import { PageHead, Sheet } from '../components/PageHead'
import { RichText } from '../components/RichText'
import { SectionDock } from '../components/SectionDock'
import { competitions, programme } from '../content/competitions'
import { useActiveSection } from '../hooks/useActiveSection'
import { appBySlug } from '../lib/apps'
import { Link } from '../router/router'
import { Hackathon } from '../sections/Hackathon'
import { Ranks } from '../sections/Ranks'
import { Win } from '../sections/Win'

const ids = competitions.map((competition) => competition.id)
const dock = competitions.map((competition) => ({ id: competition.id, figure: competition.short, name: competition.dock }))
const final = competitions.find((competition) => competition.upcoming)
const sponsuno = appBySlug('sponsuno')

const H2 = 'text-balance font-display text-[clamp(2.4rem,4.4vw,4.5rem)] leading-[0.92] tracking-[-0.05em]'
const BUTTON = 'inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-[1rem] font-medium transition-colors duration-300'

/** The ICT results in the order they happened, and one place that is still open. */
const ROAD = [
  { figure: '4th', name: 'Regionals, Zurich', year: '2026' },
  { figure: '1st', name: 'ICT Skills Battle', year: '2026' },
  { figure: '?', name: 'National final', year: '2027' },
]

export default function Competitions() {
  const active = useActiveSection(ids)

  return (
    <>
      <PageHead
        dock="bar"
        left="Competitions"
        right="2026 – 2027"
        title={['Built', 'against', 'the clock.']}
        lead={
          <p className="max-w-[34ch] text-pretty font-sans text-[1.05rem] leading-[1.45] text-ink md:text-[1.15rem]">
            A win, a regional placing, a 24 hour hackathon and a national final still to come.
          </p>
        }
      />

      <div className="relative">
        <SectionDock label="Results" page="/competitions" items={dock} active={active} />

        <Sheet ground="paper" aria-label="ICT Skills Battle and Regionals" className="px-5 pb-16 pt-24 md:px-12 md:pb-[12vh] md:pt-36">
          <Win />
          <div className="-mx-2 mt-20 md:mx-0 md:mt-36">
            <Ranks />
          </div>
        </Sheet>

        <Sheet ground="ink" over="paper" aria-label="ZentralHack" className="px-5 py-20 md:px-12 md:py-[16vh]">
          <Hackathon />
        </Sheet>

        {final?.block && (
          <Sheet ground="paper" over="ink" aria-label="National final" className="px-5 py-20 md:px-12 md:py-[16vh]">
            <article id={final.id} aria-labelledby={`${final.id}-title`} className="scroll-mt-[calc(var(--header-h)+5.5rem)] font-sans">
              <div className="flex flex-col gap-x-8 gap-y-4 md:flex-row md:items-end md:justify-between">
                <h2 id={`${final.id}-title`} className={H2}>
                  Next, the national final.
                </h2>
                <p className="max-w-[30ch] text-pretty text-[1.1rem] leading-[1.5] text-ink/80">{final.block.text}</p>
              </div>
              <ol className="road mt-12 md:mt-20">
                {ROAD.map((stop, i) => {
                  const open = i === ROAD.length - 1
                  return (
                    <li key={stop.name} className={open ? 'road__stop road__stop--open' : 'road__stop'}>
                      <p className={`font-display leading-[0.8] tracking-[-0.06em] ${open ? 'text-[clamp(9rem,21vw,21rem)] text-[#e03c0c]' : 'text-[clamp(4.5rem,9vw,9rem)]'}`}>
                        {open ? (
                          <>
                            <span aria-hidden="true">{stop.figure}</span>
                            <span className="sr-only">Result still open</span>
                          </>
                        ) : (
                          stop.figure
                        )}
                      </p>
                      <p className="road__name">
                        <span className="block text-[1.15rem] font-bold leading-[1.2] tracking-[-0.025em]">{stop.name}</span>
                        <span className="mt-0.5 block text-[1rem] text-ink/70">{stop.year}</span>
                      </p>
                    </li>
                  )
                })}
              </ol>
            </article>
          </Sheet>
        )}
      </div>

      <Sheet ground="ink" over="paper" aria-label="Youngpreneurs" className="px-3 py-3 md:px-12 md:py-[12vh]">
        <article
          id={programme.id}
          aria-labelledby={`${programme.id}-title`}
          className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] font-sans text-white lg:grid-cols-12 lg:rounded-[1.75rem]"
          style={{ backgroundColor: sponsuno?.card.tint }}
        >
          <div className="p-5 pb-0 pt-8 md:p-10 lg:col-span-6">
            <p className="text-[1rem] font-medium opacity-75">{programme.kicker}</p>
            <h2 id={`${programme.id}-title`} className={`mt-3 ${H2}`}>
              {programme.title.join(' ')}
            </h2>
            <p className="mt-5 max-w-[48ch] text-pretty text-[1.05rem] leading-[1.5] text-current/80">
              <RichText text={programme.text} />
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {programme.link && (
                <a href={programme.link.href} target="_blank" rel="noreferrer" className={`${BUTTON} bg-white text-ink hover:bg-white/85`}>
                  {programme.link.label} <Arrow to="out" />
                </a>
              )}
              <Link to="/apps/sponsuno" className={`${BUTTON} border border-white/30 hover:border-white/70 hover:bg-white/10`}>
                See the build <Arrow />
              </Link>
            </div>
          </div>
          {sponsuno && (
            <div className="flex lg:col-span-6">
              <AppStage app={sponsuno} className="mt-8 h-[15rem] w-full lg:mt-auto lg:h-[calc(100%-2.5rem)] lg:min-h-[24rem]" />
            </div>
          )}
        </article>
      </Sheet>
    </>
  )
}
