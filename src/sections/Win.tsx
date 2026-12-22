import AwardSeal from '../components/design/AwardSeal'
import { RichText } from '../components/RichText'
import { competitions } from '../content/competitions'

const win = competitions[0]

/** The win: the result as large as the screen allows, with the medal hanging off it. */
export function Win() {
  const block = win.block
  if (!block) return null
  return (
    <article id={win.id} aria-labelledby={`${win.id}-title`} className="scroll-mt-[calc(var(--header-h)+5.5rem)] grid grid-cols-1 gap-x-8 gap-y-14 lg:grid-cols-12 lg:items-end">
      <div className="relative w-fit lg:col-span-7">
        <p aria-hidden="true" className="-ml-[0.04em] font-display text-[clamp(12rem,36vw,36rem)] leading-[0.76] tracking-[-0.075em]">
          {win.short}
        </p>
        <div className="absolute -bottom-10 left-full -translate-x-[27%] lg:-bottom-12">
          <div className="medal">
            <AwardSeal text={[win.name, String(win.figure), win.note]} label="Medal" tone="#0b0b0b" size={240} speed={10} autoplay={false} sound={false} />
          </div>
        </div>
      </div>
      <div className="font-sans lg:col-span-5 lg:pb-2">
        <p className="text-[1rem] font-medium text-ink/70">
          {win.name} {win.figure}
        </p>
        <h2 id={`${win.id}-title`} className="mt-3 text-balance font-display text-[clamp(2.4rem,4.4vw,4.5rem)] leading-[0.92] tracking-[-0.05em]">
          {block.title.join(' ')}
        </h2>
        <p className="mt-5 max-w-[40ch] text-pretty text-[1.1rem] leading-[1.5] text-ink/80">
          <RichText text={block.text} />
        </p>
        {block.kicker && <p className="mt-5 text-[1rem] font-semibold">{block.kicker}</p>}
      </div>
    </article>
  )
}
