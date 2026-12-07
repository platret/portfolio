import PouredChrome from '../components/design/PouredChrome'
import { FactRows } from '../components/FactRows'
import { PageHead, Sheet } from '../components/PageHead'
import { site } from '../content/site'
import { Now } from '../sections/Now'

export default function About() {
  return (
    <>
      <PageHead
        left="About"
        right={site.location}
        title={site.about.heading}
        lead={<p className="max-w-[36ch] text-pretty text-[0.85rem] leading-[1.7] text-ink/80 md:text-sm">{site.about.text}</p>}
      />

      <Sheet ground="paper" aria-labelledby="facts-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="label text-ink/60">Facts</p>
            <h2 id="facts-title" className="mt-5 font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]">
              The short
              <br />
              <span className="text-ink/45">version.</span>
            </h2>
          </div>
          <FactRows rows={site.facts} className="md:col-span-6 md:col-start-7 md:self-end" />
        </div>
      </Sheet>

      <Sheet ground="ink" over="paper" id="now" aria-labelledby="now-title" className="overflow-hidden">
        {/* Poured chrome in the site's orange, the hero's metal come back as a pause. Press it and it dents. */}
        <div className="relative h-[clamp(16rem,52svh,32rem)]">
          <PouredChrome tint="#ff7a4f" speed={0.8} />
        </div>
        <Now />
      </Sheet>
    </>
  )
}
