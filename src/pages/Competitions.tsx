import { ShotStrip } from '../components/apps/ShotStrip'
import SplitGate from '../components/design/SplitGate'
import { PageHead, Sheet } from '../components/PageHead'
import { competitions, programme, type Competition } from '../content/competitions'
import { appBySlug } from '../lib/apps'
import { Link, navigate } from '../router/router'
import { RESULTS } from '../content/results'
import { FigureList } from '../sections/Figures'
import { Hackathon } from '../sections/Hackathon'

const KICKER = 'label text-accent'
const BODY = 'text-[0.8rem] leading-[1.8] text-paper/70 md:text-sm'
const LINK = 'label inline-flex min-h-11 items-center gap-2 border-b border-paper/30 transition-[color,border-color] duration-500 hover:border-paper'
const H2 = 'font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]'

type Block = NonNullable<Competition['block']>
type WithBlock = Competition & { block: Block }

const withBlock = (competition: Competition): competition is WithBlock => Boolean(competition.block)

const past = competitions.filter(withBlock).filter((competition) => !competition.upcoming)
const final = competitions.find((competition) => competition.id === 'national-final')

/** The path to the final, as rows behind the split word. */
const ACTS = [
  { time: '2026', name: 'ICT Skills Battle', kind: '1st' },
  { time: '2026', name: 'Regionals', kind: '4th' },
  { time: '2027', name: 'National final', kind: 'Next' },
]

/** The two-sided label row that opens every block on the page. */
function LabelRow({ left, right }: { left: string; right: string }) {
  return (
    <div className="label mb-8 flex items-end justify-between gap-6 text-paper/60 md:mb-12">
      <span>{left}</span>
      <span className="text-right">{right}</span>
    </div>
  )
}

export default function Competitions() {
  return (
    <>
      <PageHead
        left="Competitions"
        right="2026 – 2027"
        title={['Built against', 'the clock.']}
        lead={
          <p className="max-w-[34ch] text-pretty text-[0.85rem] leading-[1.7] text-ink/80 md:text-sm">
            A win, a regional placing, a 24 hour hackathon and a national final still to come.
          </p>
        }
      />

      <Sheet ground="paper" aria-labelledby="results-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <p className="label text-ink/60">Results</p>
        <h2 id="results-title" className={`mt-5 ${H2}`}>
          Four, as
          <br />
          <span className="text-ink/45">they happened.</span>
        </h2>
        <div className="mt-10 md:mt-16">
          <FigureList items={RESULTS} />
        </div>
      </Sheet>

      <Sheet ground="ink" over="paper" aria-label="The win and the hackathon">
        {past.map(({ id, block }) => {
          const app = block.app ? appBySlug(block.app) : undefined
          const shots = app?.screenshots.filter((shot) => shot.frame !== 'phone').slice(0, 3) ?? []
          return (
            <article key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 px-5 pt-16 md:px-12 md:pt-[14vh]">
              <LabelRow left={block.label[0]} right={block.label[1]} />
              <div className="hairline grid grid-cols-1 gap-x-8 gap-y-12 border-t pt-8 md:grid-cols-12 md:pt-12">
                <div className="md:col-span-5">
                  {block.kicker && <p className={`mb-6 ${KICKER}`}>{block.kicker}</p>}
                  <h2 id={`${id}-title`} className={H2}>
                    {block.title.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </h2>
                  <p className={`mt-8 max-w-[44ch] ${BODY}`}>{block.text}</p>
                  {app && (
                    <Link to={`/apps/${app.slug}`} data-cursor="hover" className={`mt-6 ${LINK}`}>
                      {app.name}, the app <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
                {app && shots.length > 0 && (
                  <div className="min-w-0 md:col-span-7">
                    <ShotStrip app={app} shots={shots} column />
                  </div>
                )}
              </div>
            </article>
          )
        })}

        <Hackathon />
      </Sheet>

      {final?.block && (
        <Sheet ground="paper" over="ink" id={final.id} aria-labelledby={`${final.id}-title`} className="scroll-mt-24 px-5 py-16 md:px-12 md:py-[12vh]">
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              <p className="label text-ink/60">{final.block.label.join(', ')}</p>
              <h2 id={`${final.id}-title`} className={`mt-5 ${H2}`}>
                National
                <br />
                <span className="text-ink/45">final.</span>
              </h2>
              <p className="mt-8 max-w-[36ch] text-[0.8rem] leading-[1.75] text-ink/70 md:text-sm">
                {final.block.text} Scroll inside the word to open it: behind it is the road there.
              </p>
            </div>
            {/* data-lenis-prevent: the gate owns its scroll, so Lenis must not take the wheel from it. */}
            <div className="h-[min(30rem,70svh)] min-h-[20rem] font-sans md:col-span-7" data-lenis-prevent>
              <SplitGate word="FINAL" label="ICT Skills" kicker="Switzerland" behind="the road to the final" date={`${final.figure}, still to come`} acts={ACTS} cta="See the whole path" tone="#0b0b0b" onAction={() => navigate('/history')} sound={false} />
            </div>
          </div>
        </Sheet>
      )}

      <Sheet ground="ink" over="paper" id={programme.id} aria-labelledby={`${programme.id}-title`} className="scroll-mt-24 px-5 py-16 md:px-12 md:py-[14vh]">
        <LabelRow left="Programme" right="Not a competition" />
        <div className="hairline grid grid-cols-1 gap-x-8 border-t pt-8 md:grid-cols-12 md:pt-12">
          <div className="md:col-span-6">
            <p className={`mb-6 ${KICKER}`}>{programme.kicker}</p>
            <h2 id={`${programme.id}-title`} className={H2}>
              {programme.title.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>
          </div>
          <div className="mt-8 md:col-span-5 md:col-start-8 md:mt-0 md:self-end">
            <p className={`max-w-[48ch] ${BODY}`}>{programme.text}</p>
            {programme.link && (
              <a href={programme.link.href} target="_blank" rel="noreferrer" data-cursor="hover" className={`group mt-6 ${LINK}`}>
                {programme.link.label}
                <span aria-hidden="true" className="transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5">
                  ↗
                </span>
              </a>
            )}
          </div>
        </div>
      </Sheet>
    </>
  )
}
