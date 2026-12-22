import { useRef } from 'react'
import { GITHUB_URL } from '../content/site'
import { useInView } from '../hooks/useInView'
import { useLatestCommit } from '../hooks/useLatestCommit'

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** '12 minutes ago', 'yesterday', and after a month the date itself. */
function ago(date: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(date)) / 60_000))
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 24 * 60) return relative.format(-Math.floor(minutes / 60), 'hour')
  const days = Math.floor(minutes / (24 * 60))
  return days < 30 ? relative.format(-days, 'day') : day.format(new Date(date))
}

/** The last thing I pushed, on one line at the foot of every page. GitHub is asked when the foot comes near.
 *  Until it answers, and when it does not, the line links to my GitHub page. Both take the same space. */
export function LatestCommit({ look }: { look: 'wide' | 'phone' }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const commit = useLatestCommit(useInView(ref, '0px 0px 600px 0px'))
  const title = commit?.title ?? 'See what I am building'
  const where = commit ? `${commit.project}, ${ago(commit.date)}` : 'GitHub'
  const link = { ref, href: commit?.url ?? GITHUB_URL, target: '_blank', rel: 'noreferrer' }

  if (look === 'phone')
    return (
      <a {...link} className="press mt-6 block border-t border-[#f2f0eb]/15 pt-4">
        <span className="block text-[0.9375rem] text-[#f2f0eb]/60">Latest commit</span>
        <span className="mt-1 block truncate text-[1.0625rem] font-semibold tracking-[-0.02em]">{title}</span>
        <span className="block truncate text-[0.9375rem] text-[#f2f0eb]/60">{where}</span>
      </a>
    )

  return (
    <a
      {...link}
      data-cursor="hover"
      className="mt-10 flex items-baseline gap-x-6 border-t border-ink/20 py-5 text-xs transition-colors duration-[600ms] ease-out-expo hover:text-ink/60 md:mt-14"
    >
      <span className="flex-none">Latest commit</span>
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <span className="flex-none">
        {where} <span aria-hidden="true">↗</span>
      </span>
    </a>
  )
}
