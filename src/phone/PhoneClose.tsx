import { Blade } from '../components/Blade'
import { LatestCommit } from '../components/LatestCommit'
import { pressPage } from '../content/nav'
import { site } from '../content/site'
import { copyText, openPalette } from '../lib/ui'
import { Link } from '../router/router'

// The finger gets half the gap on both sides of a word too. With that even an X is 44 px wide.
const SMALL = 'press relative after:absolute after:inset-y-0 after:-inset-x-3 inline-flex min-h-11 min-w-5 items-center justify-center text-[1rem] font-medium text-[#f2f0eb]/85'

/** The last thing on every page: one black card with the mark on it and one thing to do. */
export function PhoneClose() {
  return (
    <footer id="contact" className="phone bg-[#f2f0eb] px-2 pb-2 pt-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-ink px-5 pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] text-[#f2f0eb]">
        <Blade className="ml-auto mr-[-4.5rem] mt-2 w-[19rem] text-[#ff4a17]" />
        <h2 className="-mt-2 font-display text-[clamp(2.7rem,13.4vw,3.6rem)] leading-[0.92] tracking-[-0.06em]">
          Got an idea?
          <span className="block text-[#f2f0eb]/50">Write me.</span>
        </h2>
        <a
          href={`mailto:${site.email}`}
          data-contact-link
          className="press mt-7 inline-flex min-h-[3.25rem] items-center rounded-full bg-[#ff4a17] px-7 text-[1.125rem] font-semibold tracking-[-0.02em] text-ink"
        >
          Email me
        </a>
        <ul className="mt-7 flex flex-wrap gap-x-6">
          {site.links.map((link) => (
            <li key={link.label}>
              <a href={link.href} target="_blank" rel="noreferrer" className={SMALL}>
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => copyText(site.email, site.copiedEmail)} className={SMALL}>
              Copy email
            </button>
          </li>
          <li>
            <button type="button" onClick={openPalette} className={SMALL}>
              Search
            </button>
          </li>
          <li>
            <Link to={pressPage.to} className={SMALL}>
              {pressPage.label}
            </Link>
          </li>
        </ul>
        <LatestCommit look="phone" />
      </div>
    </footer>
  )
}
