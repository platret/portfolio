import ReadingLight from '../components/design/ReadingLight'
import { Link } from '../router/router'

/** The about text on paper, read by scrolling: Construct Design's Reading light.
 *  Brackets mark the phrases the highlighter is pulled across. */
const TEXT =
  'I care about [how an interface feels], down to the easing curve and the empty state. I also dabble in full-stack: Java backends, native iOS apps, AI agent pipelines and automated workflows. I like [building the whole application] and figuring out how the pieces fit together.'

export function Statement() {
  return (
    // The sheet: paper with big rounded top corners, laid on the hero's orange.
    <div className="bg-[#ff4a17]">
      <section aria-labelledby="statement-title" className="ground-paper rounded-t-[1.75rem] px-5 pb-20 pt-16 md:rounded-t-[3rem] md:px-12 md:pb-[16vh] md:pt-[14vh]">
        <div className="grid gap-12 md:grid-cols-12 md:gap-x-8">
          <div className="md:col-span-5">
            <p className="label text-ink/55">About</p>
            <h2 id="statement-title" className="mt-5 font-display text-[clamp(3.2rem,6.6vw,7.5rem)] leading-[0.86] tracking-[-0.05em]">
              Frontend,
              <br />
              <span className="text-ink/45">mostly.</span>
            </h2>
            <Link to="/about" className="label mt-10 inline-flex min-h-11 items-center gap-2 border-b border-ink/25 text-ink transition-[color,border-color] duration-500 hover:border-ink">
              More about me <span aria-hidden="true">→</span>
            </Link>
          </div>

          {/* data-lenis-prevent: the block owns its scroll, so Lenis must not take the wheel from it. */}
          <div className="h-[min(30rem,72svh)] min-h-[20rem] font-sans md:col-span-6 md:col-start-7 md:self-end" data-lenis-prevent>
            <ReadingLight text={TEXT} label="Alex" note="What I care about" accent="#ff4a17" sound={false} />
          </div>
        </div>
      </section>
    </div>
  )
}
