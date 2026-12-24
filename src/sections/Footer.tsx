import { Bubble } from '../components/Bubble'
import CopyField from '../components/design/CopyField'
import PowderLight from '../components/design/PowderLight'
import { LatestCommit } from '../components/LatestCommit'
import { pressPage } from '../content/nav'
import { site } from '../content/site'
import { Link } from '../router/router'

const LINK = 'inline-flex min-h-11 items-center transition-[color,border-color] duration-[600ms] ease-out-expo hover:text-ink/60 pointer-fine:min-h-6'

/** The closing scene of every page: the hero's orange returns with the one action, the email, and a sun
 *  going down behind the last lines. Construct Design's Copy field copies the address with a press (it never
 *  presses itself: `autoplay` is off). `compact` trims the top space on inner pages. */
export function Footer({ compact = false }: { compact?: boolean }) {
  return (
    <footer id="contact" className={`site-footer ground-orange relative overflow-hidden pt-16 ${compact ? 'md:pt-[min(12vh,9vw)]' : 'md:pt-[min(18vh,12vw)]'}`}>
      <div className="px-5 md:px-12">
        <div className="label mb-10 flex items-end justify-between text-ink/80 md:mb-14">
          <span>Contact</span>
          <span>Say hi</span>
        </div>

        {/* One line across the page from 1024px, so nothing stands empty beside it. Two lines below that. */}
        <h2 className="font-display text-[clamp(3.2rem,9vw,9rem)] leading-[0.86] tracking-[-0.05em] lg:whitespace-nowrap lg:text-[9.4vw]">
          Got an idea? <br className="lg:hidden" />
          <span className="text-ink/60">Write me.</span>
        </h2>

        {/* Every way to reach me on one row: the address to copy or open on the left, the profiles on the right. */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 md:mt-12">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <CopyField command={site.email} prompt="→" tone="#ff4a17" label="Copy email address" sound={false} autoplay={false} />
            <a href={`mailto:${site.email}`} className="label inline-flex min-h-11 items-center gap-2 border-b border-ink/30 transition-[color,border-color] duration-500 hover:border-ink" data-contact-link>
              Open in mail <span aria-hidden="true">↗</span>
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-7 text-[0.7rem] md:text-xs">
            {site.links.map((link) => (
              <li key={link.label}>
                <a href={link.href} target="_blank" rel="noreferrer" className={LINK}>
                  <span className="sign-name">
                    <span aria-hidden="true" className="sign-name__logo">
                      <Bubble sign={{ mark: link.mark }} lazy />
                    </span>
                    {link.label}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Powder light, paper on orange: the page ends on a low sun in the site's own grain, and the last two
          lines stand in its sky. Bring the pointer in and it comes to you. */}
      <PowderLight tone="#f2f0eb" ground="#ff4a17" grain={0.6} speed={0.8}>
        <div className="px-5 pb-[clamp(8rem,min(24vh,22vw),14rem)] md:px-12">
          <LatestCommit look="wide" />
          <div className="flex items-baseline justify-between gap-6 border-t border-ink/20 pt-5 text-[0.7rem] text-ink/80 md:text-xs">
            {/* The pixel font squeezes its © into a sliver: the sign alone is set in the text face. */}
            <span>
              <span className="font-sans">©</span> 2026 {site.name}
            </span>
            <Link to={pressPage.to} className={LINK}>
              {pressPage.label}
            </Link>
            <span>{site.location}</span>
          </div>
        </div>
      </PowderLight>
    </footer>
  )
}
