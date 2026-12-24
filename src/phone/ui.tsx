import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { Link } from '../router/router'

// The phone layout's few parts. One paper ground, one face, four sizes.

/** The page name. */
export const TITLE = 'font-display text-[clamp(2.9rem,14.4vw,4rem)] leading-[0.9] tracking-[-0.06em] outline-none'
/** The name of a section. No smallest size in rem: with larger text in the browser a long word would leave the screen. */
export const HEADING = 'font-display text-[min(10.6vw,2.9rem)] leading-[0.95] tracking-[-0.055em]'
/** The name of one thing in a list. */
export const NAME = 'text-[min(1.5rem,9vw)] font-bold leading-[1.1] tracking-[-0.045em]'
export const TEXT = 'text-pretty text-[1.0625rem] leading-[1.55] tracking-[-0.01em]'
export const QUIET = 'text-ink/65'

const BUTTON = 'press inline-flex min-h-[2.875rem] items-center gap-2 rounded-full px-5 text-[1rem] font-semibold tracking-[-0.015em]'
const LOOK = {
  solid: 'bg-ink text-[#f2f0eb]',
  line: 'shadow-[inset_0_0_0_1.5px_#0b0b0b] text-ink',
  orange: 'bg-[#ff4a17] text-ink',
}

type ButtonProps = { look?: keyof typeof LOOK; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>

/** A link out of the site: a download, a website, the code. */
export function OutButton({ look = 'solid', children, ...rest }: ButtonProps) {
  return (
    <a target="_blank" rel="noreferrer" {...rest} className={`${BUTTON} ${LOOK[look]}`}>
      {children}
    </a>
  )
}

/** A link to a page of the site. */
export function PageButton({ to, look = 'line', children }: { to: string; look?: keyof typeof LOOK; children: ReactNode }) {
  return (
    <Link to={to} className={`${BUTTON} ${LOOK[look]}`}>
      {children}
    </Link>
  )
}

/** The top of an inner page: its name, a line about it, all on the paper the page is made of. */
export function PhoneHead({ title, quiet, children }: { title: string; quiet?: string; children?: ReactNode }) {
  return (
    <header className="px-5 pt-[calc(env(safe-area-inset-top,0px)+3.25rem)]">
      <h1 tabIndex={-1} className={TITLE}>
        {title} {quiet && <span className="block text-ink/45">{quiet}</span>}
      </h1>
      {children && <div className={`mt-5 max-w-[34ch] ${TEXT}`}>{children}</div>}
    </header>
  )
}
