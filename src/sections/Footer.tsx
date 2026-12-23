import CopyField from '../components/design/CopyField'
import PowderLight from '../components/design/PowderLight'
import { LatestCommit } from '../components/LatestCommit'
import { site } from '../content/site'

const LINK = 'inline-flex min-h-11 items-center transition-[color,border-color] duration-[600ms] ease-out-expo hover:text-ink/60 md:min-h-0'

/** The closing scene of every page: the hero's orange returns with the one action, the email, and a sun
 *  going down behind the last line. Construct Design's Copy field copies the address with a press (it never
 *  presses itself: `autoplay` is off). `compact` trims the top space on inner pages. */
export function Footer({ compact = false }: { compact?: boolean }) {
  return (
    <footer id="contact" className={`ground-orange relative overflow-hidden px-5 pt-16 md:px-12 ${compact ? 'md:pt-[min(12vh,9vw)]' : 'md:pt-[min(18vh,12vw)]'}`}>
      <div className="label mb-10 flex items-end justify-between text-ink/70 md:mb-14">
        <span>Contact</span>
        <span>Say hi</span>
      </div>

      {/* The question on the left, the answer to it on the right: one way to copy the address, one to open the mail app. */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
        <h2 className="whitespace-nowrap font-display text-[clamp(3.2rem,9vw,9rem)] leading-[0.86] tracking-[-0.05em] lg:col-span-6">
          Got an idea?
          <br />
          <span className="text-ink/55">Write me.</span>
        </h2>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:col-span-6 lg:col-start-7 lg:self-end lg:pb-2">
          <CopyField command={site.email} prompt="→" tone="#ff4a17" label="Copy email address" sound={false} autoplay={false} />
          <a href={`mailto:${site.email}`} className="label inline-flex min-h-11 items-center gap-2 border-b border-ink/30 transition-[color,border-color] duration-500 hover:border-ink" data-contact-link>
            Open in mail <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      <div className="mt-4 md:mt-[5vh]">
        <LatestCommit look="wide" />
      </div>

      <div className="flex flex-col items-start gap-4 border-t border-ink/20 pt-5 text-[0.7rem] sm:flex-row sm:items-baseline sm:justify-between md:text-xs">
        <ul className="flex flex-wrap gap-x-6">
          {site.links.map((link) => (
            <li key={link.label}>
              <a href={link.href} target="_blank" rel="noreferrer" className={LINK}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <span className="text-ink/70">
          © 2026 {site.name} · {site.location}
        </span>
      </div>

      {/* Powder light, paper on orange: the page ends on a low sun in the site's own grain. Bring the pointer in and it comes to you. */}
      <div className="relative -mx-5 h-[clamp(13rem,min(40vh,36vw),26rem)] md:-mx-12">
        <PowderLight tone="#f2f0eb" ground="#ff4a17" grain={0.6} speed={0.8} />
      </div>
    </footer>
  )
}
