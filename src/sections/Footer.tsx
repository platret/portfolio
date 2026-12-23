import { useRef } from 'react'
import { m } from 'framer-motion'
import BitDunes from '../components/design/BitDunes'
import CopyField from '../components/design/CopyField'
import { LatestCommit } from '../components/LatestCommit'
import { site } from '../content/site'
import { EASE_OUT, DUR } from '../lib/motion'
import { useFitText } from '../hooks/useFitText'

const LINK = 'inline-flex min-h-11 items-center transition-[color,border-color] duration-[600ms] ease-out-expo hover:text-ink/60 md:min-h-0'

/** The closing scene of every page: the hero's orange returns with the one action, the email.
 *  Construct Design's Copy field copies it with a press (it never presses itself: `autoplay` is off).
 *  `compact` trims the top space on inner pages. */
export function Footer({ compact = false }: { compact?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLAnchorElement>(null)
  useFitText(containerRef, textRef, site.email)

  return (
    <footer id="contact" className={`ground-orange relative overflow-hidden px-5 pb-6 pt-16 md:px-12 md:pb-10 ${compact ? 'md:pt-[12vh]' : 'md:pt-[18vh]'}`}>
      <div className="label mb-10 flex items-end justify-between text-ink/70 md:mb-14">
        <span>Contact</span>
        <span>Say hi</span>
      </div>

      <h2 className="font-display text-[clamp(3.2rem,9vw,9rem)] leading-[0.86] tracking-[-0.05em]">
        Got an idea?
        <br />
        <span className="text-ink/55">Write me.</span>
      </h2>

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 md:mt-14">
        <CopyField command={site.email} prompt="→" tone="#ff4a17" label="Copy email address" sound={false} autoplay={false} />
        <a href={`mailto:${site.email}`} className="label inline-flex min-h-11 items-center gap-2 border-b border-ink/30 transition-[color,border-color] duration-500 hover:border-ink" data-contact-link>
          Open in mail <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div ref={containerRef} className="mt-16 w-full md:mt-24" aria-hidden="true">
        <m.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: DUR.slow, ease: EASE_OUT }}
        >
          <a
            ref={textRef}
            href={`mailto:${site.email}`}
            tabIndex={-1}
            className="flex w-max origin-left items-center whitespace-nowrap font-display leading-[0.85] tracking-[-0.05em] transition-transform duration-[800ms] ease-out-expo motion-safe:hover:translate-x-[1vw] motion-safe:hover:-skew-x-6"
            data-cursor="hover"
          >
            {site.email}
          </a>
        </m.div>
      </div>

      <LatestCommit look="wide" />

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

      {/* Bit dunes, tone on tone: the orange runs out into a one-bit desert. Bring the pointer in and it carries a torch. */}
      <div className="relative -mx-5 -mb-6 mt-8 h-[clamp(8rem,24vh,15rem)] md:-mx-12 md:-mb-10 md:mt-12">
        <BitDunes ink="#d23b0d" paper="#ff4a17" pixel={4} speed={0.6} />
      </div>
    </footer>
  )
}
