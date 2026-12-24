import AwardSeal from '../components/design/AwardSeal'
import { AppStage } from '../components/apps/AppStage'
import { RichParagraphs, RichText } from '../components/RichText'
import type { Staged } from '../content/apps'
import { competitions, programme, ranks } from '../content/competitions'
import { hackathon as hack } from '../content/hackathon'
import { appBySlug } from '../lib/apps'
import { asset } from '../lib/paths'
import { Link } from '../router/router'
import { Results } from './Results'
import { HEADING, OutButton, PageButton, PhoneHead, QUIET, TEXT } from './ui'
import { PAPER, usePageGround } from './usePageGround'

const [win, regional, , final] = competitions
const sponsuno = appBySlug('sponsuno')
const LAST = Math.max(...ranks.map((rank) => rank.place))
const BIG = 'font-display leading-[0.78] tracking-[-0.07em]'

/** An app's screens on its colour; a tap opens the app. */
function Picture({ slug }: { slug: string }) {
  const app = appBySlug(slug)
  if (!app) return null
  return (
    <Link to={`/apps/${slug}`} className="press press--big mt-7 block overflow-hidden rounded-[1.375rem]" style={{ backgroundColor: app.card.tint }}>
      <span className="sr-only">Open {app.name}</span>
      <AppStage app={app} first className="h-[57vw] pt-3" />
    </Link>
  )
}

/** Screens that lead nowhere, on their colour: what is on them is read out. */
function Screens({ stage, className }: { stage: Staged; className: string }) {
  return (
    <div className={`overflow-hidden rounded-[1.375rem] ${className}`} style={{ backgroundColor: stage.card.tint }}>
      <AppStage app={stage} described className="h-[57vw] pt-3" />
    </div>
  )
}

/** All results on the first screen, then the story behind each, top to bottom on one ground. */
export default function Competitions() {
  usePageGround(PAPER)

  return (
    <div className="phone ground-paper pb-14">
      <PhoneHead title="Built against" quiet="the clock." />
      <div className="mt-8 px-5">
        <Results />
      </div>

      <div className="mt-10 space-y-24 px-5">
        <article id={win.id} aria-labelledby={`${win.id}-title`}>
          <div className="relative w-fit">
            <p aria-hidden="true" className={`${BIG} -ml-[0.04em] text-[clamp(10rem,56vw,15rem)]`}>
              {win.short}
            </p>
            <div className="absolute -bottom-9 left-full -translate-x-[42%]">
              <div className="medal medal--phone">
                <AwardSeal text={[win.name, String(win.figure), win.note]} label="Medal" tone="#0b0b0b" size={240} speed={10} autoplay={false} sound={false} />
              </div>
            </div>
          </div>
          <h2 id={`${win.id}-title`} className={`mt-14 ${HEADING}`}>
            {win.block?.title.join(' ')}
          </h2>
          <p className={`mt-4 ${TEXT}`}>
            <RichText text={win.block?.text ?? ''} />
          </p>
          <p className="mt-4 text-[1.0625rem] font-semibold tracking-[-0.02em]">
            {win.block?.kicker}, {win.figure}
          </p>
        </article>

        <article id={regional.id} aria-labelledby={`${regional.id}-title`}>
          <h2 id={`${regional.id}-title`} className={HEADING}>
            {regional.name}
          </h2>
          <ul className="mt-7 space-y-6">
            {ranks.map((rank) => (
              <li key={rank.where}>
                <p className="text-[1.25rem] font-bold tracking-[-0.035em]">
                  <RichText text={`${rank.place}th in ${rank.where}`} />
                </p>
                <div aria-hidden="true" className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${LAST}, minmax(0, 1fr))` }}>
                  {Array.from({ length: LAST }, (_, i) => (
                    <span key={i} className={`h-9 rounded-full ${i + 1 === rank.place ? 'bg-[#ff4a17]' : i + 1 < rank.place ? 'bg-ink/20' : 'bg-ink/[0.06]'}`} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article id="zentralhack" aria-labelledby="zentralhack-title">
          <p aria-hidden="true" className={`${BIG} -ml-[0.03em] text-[clamp(8.5rem,46vw,13rem)]`}>
            24<span className="text-[#e03c0c]">h</span>
          </p>
          <img
            src={asset(hack.photo.small)}
            alt={hack.photo.alt}
            width={900}
            height={900}
            loading="lazy"
            decoding="async"
            className="mt-8 aspect-square w-full rounded-[1.375rem] object-cover"
          />
          <h2 id="zentralhack-title" className={`mt-8 ${HEADING}`}>
            {hack.title.join(' ')}
          </h2>
          <p className={`mt-3 text-[1rem] ${QUIET}`}>
            {hack.event}, {hack.month}. {hack.team}.
          </p>
          <p className={`mt-4 ${TEXT}`}>
            <RichText text={hack.text} />
          </p>
          <Screens stage={hack.stages.web} className="mt-7" />
          <p className={`mt-7 ${TEXT}`}>
            <RichText text={hack.built} />
          </p>
          <Screens stage={hack.stages.phones} className="mt-7" />
          <div className="mt-5 flex flex-wrap gap-2">
            {hack.links.map((link, i) => (
              <OutButton key={link.label} href={link.href} look={i === 0 ? 'solid' : 'line'}>
                {link.label}
                <span className="sr-only">, {hack.name}</span>
              </OutButton>
            ))}
          </div>
          <ol className="mt-9 border-b border-ink/15">
            {hack.beats.map((beat) => (
              <li key={beat.label} className="border-t border-ink/15 py-4">
                <p className="text-[1.1875rem] font-bold tracking-[-0.035em]">{beat.label}</p>
                <p className={`mt-1 ${TEXT} ${QUIET}`}>
                  <RichText text={beat.detail} />
                </p>
              </li>
            ))}
          </ol>
        </article>

        <article id={final.id} aria-labelledby={`${final.id}-title`}>
          <p aria-hidden="true" className={`${BIG} -ml-[0.03em] text-[clamp(6.5rem,35vw,10rem)] text-[#e03c0c]`}>
            {final.short}
          </p>
          <h2 id={`${final.id}-title`} className={`mt-7 ${HEADING}`}>
            Next, the national final.
          </h2>
          <p className={`mt-4 ${TEXT}`}>{final.block?.text}</p>
        </article>

        <article id={programme.id} aria-labelledby={`${programme.id}-title`}>
          <h2 id={`${programme.id}-title`} className={HEADING}>
            {programme.title.join(' ')}
          </h2>
          <p className={`mt-3 text-[1rem] ${QUIET}`}>{programme.kicker}</p>
          <div className={`mt-4 ${TEXT}`}>
            <RichParagraphs texts={[programme.text]} />
          </div>
          {sponsuno && <Picture slug={sponsuno.slug} />}
          <div className="mt-5 flex flex-wrap gap-2">
            {programme.link && <OutButton href={programme.link.href}>{programme.link.label}</OutButton>}
            <PageButton to="/apps/sponsuno">See the build</PageButton>
          </div>
        </article>
      </div>
    </div>
  )
}
