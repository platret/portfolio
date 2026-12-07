import { useState } from 'react'
import GlyphSmoke from '../components/design/GlyphSmoke'
import PileUp from '../components/design/PileUp'
import { MaskedLines } from '../components/MaskedLines'
import { PageHead, Sheet } from '../components/PageHead'
import { history, type HistoryItem } from '../content/history'
import { Link } from '../router/router'
import { Path } from '../sections/Path'

/** Every hue has an owner: orange is a competition, ink is something I built, white is a milestone. */
function tone(item: HistoryItem): { tone: string; ink: string } {
  if (item.to?.startsWith('/competitions')) return { tone: '#ff4a17', ink: '#0b0b0b' }
  if (item.to?.startsWith('/apps')) return { tone: '#0b0b0b', ink: '#f2f0eb' }
  return { tone: '#ffffff', ink: '#0b0b0b' }
}

const steps = history.map((item) => ({
  title: item.title,
  line: item.detail,
  tag: item.upcoming ? `${item.year}, up next` : item.month ? `${item.month} ${item.year}` : item.year,
  ...tone(item),
}))

export default function History() {
  const [top, setTop] = useState(0)
  const item = history[top]

  return (
    <>
      <PageHead
        left="History"
        right={`${history[0].year} – ${history[history.length - 1].year}`}
        title={['Where it', 'has gone.']}
        lead={
          <p className="max-w-[34ch] text-pretty text-[0.85rem] leading-[1.7] text-ink/80 md:text-sm">
            From the first lines of HTML in 2022 to an apprenticeship, a startup and a national final.
          </p>
        }
      />

      <Sheet ground="paper" aria-labelledby="pile-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-12 md:items-center">
          <div className="md:col-span-4">
            <p className="label text-ink/60">Step by step</p>
            <h2 id="pile-title" className="mt-5 font-display text-[clamp(2.8rem,5.2vw,6rem)] leading-[0.86] tracking-[-0.05em]">
              {history.length} steps,
              <br />
              <span className="text-ink/45">one pile.</span>
            </h2>
            <p className="mt-8 max-w-[34ch] text-[0.8rem] leading-[1.75] text-ink/70 md:text-sm">
              Scroll inside the pile to deal the next one. Orange is a competition, black is something I built, white is a milestone.
            </p>
            {item?.to && (
              <Link to={item.to} className="label mt-8 inline-flex min-h-11 items-center gap-2 border-b border-ink/30 transition-[color,border-color] duration-500 hover:border-ink">
                Open {item.title} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
          {/* data-lenis-prevent: the pile owns its scroll, so Lenis must not take the wheel from it. */}
          <div className="h-[min(38rem,78svh)] min-h-[24rem] font-sans md:col-span-8" data-lenis-prevent>
            <PileUp steps={steps} label="Alex" note={`${history[0].year} to ${history[history.length - 1].year}`} onStep={setTop} sound={false} />
          </div>
        </div>
      </Sheet>

      <Sheet ground="ink" over="paper" aria-labelledby="path-title" className="overflow-hidden">
        {/* Glyph smoke: the years before the list, set in type. The pointer is a match: what it touches catches orange. */}
        <div className="relative h-[clamp(20rem,58svh,36rem)]">
          <GlyphSmoke tone="#ff4a17" ink="#7a7771" ground="#0b0b0b" size={13}>
            <div className="pointer-events-none flex h-full flex-col justify-end bg-gradient-to-t from-ink via-ink/40 to-transparent px-5 pb-10 md:px-12 md:pb-14">
              <p className="label text-paper/60">The whole list</p>
              <MaskedLines
                as="h2"
                id="path-title"
                lines={['Every step,', 'in order.']}
                inView
                className="mt-5 font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]"
              />
            </div>
          </GlyphSmoke>
        </div>
        <Path />
      </Sheet>
    </>
  )
}
