import { Fragment } from 'react'
import type { App } from '../../content/apps'
import { linkLabel, pagesInLedger, repoLabel } from '../../lib/apps'

const ROW = 'hairline grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-2 border-t text-[0.75rem] lg:gap-3 xl:gap-6 xl:text-sm'
const QUIET = 'min-h-12 py-3.5'
// The first link leads: the site's own face, a step larger, in a row a little higher. Weight, not a colour.
const LEAD = 'min-h-14 py-4'
// The ledger stands on the orange, where small ink type needs 80% to reach 4.5:1.
const LABEL = 'text-paper/80'

/** An address may break after a dot or a slash, so a narrow column wraps it between its parts. */
const breakable = (value: string) =>
  value.split(/(?<=[./])(?=\S)/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ))

type Row = { label: string; value: string; href: string; className?: string }

function LinkRow({ label, value, href, className, lead }: Row & { lead: boolean }) {
  return (
    <li className={className}>
      <a href={href} target="_blank" rel="noreferrer" title={href} data-cursor="hover" className={`${ROW} ${lead ? LEAD : QUIET} group -outline-offset-2 active:bg-paper/10`}>
        <span className={`${LABEL} transition-[color,border-color] duration-[600ms] ease-out-expo group-hover:text-paper`}>{label}</span>
        <span className="flex min-w-0 items-baseline justify-end gap-1 text-right lg:gap-2 text-paper">
          <span className={`min-w-0 text-balance [overflow-wrap:anywhere] ${lead ? 'font-sans text-base font-semibold tracking-[-0.015em]' : ''}`}>{breakable(value)}</span>
          <span aria-hidden="true" className="flex-none text-accent transition-transform duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5">
            ↗
          </span>
          <span className="sr-only">, opens in a new tab</span>
        </span>
      </a>
    </li>
  )
}

function TextRow({ label, value, dim = false }: { label: string; value: string; dim?: boolean }) {
  return (
    <li className={`${ROW} ${QUIET}`}>
      <span className={LABEL}>{label}</span>
      <span className={`min-w-0 text-balance text-right ${dim ? 'text-paper/80' : 'text-paper'}`}>{value}</span>
    </li>
  )
}

/** Where the app can be opened, installed or read. A missing link is simply a missing row;
 *  the status row is always there, so the block is never empty. */
export function LinkLedger({ app }: { app: App }) {
  // Open and install come before everything that is only to read. An app that cannot be installed has its demo second.
  const start: Row[] = []
  if (app.liveUrl) start.push({ label: 'Open', value: linkLabel(app.liveUrl), href: app.liveUrl })
  if (app.installUrl && app.installLabel) start.push({ label: 'Install', value: app.installLabel, href: app.installUrl })
  app.pages?.forEach((page) => start.push({ label: page.label, value: page.value, href: page.url, className: pagesInLedger(app) }))
  if (app.repoUrl) start.push({ label: 'Code', value: repoLabel(app.repoUrl), href: app.repoUrl })

  const credits: Row[] = (app.listings ?? []).map((listing) => ({ label: 'Listed on', value: listing.label, href: listing.url }))
  if (app.basedOn) credits.push({ label: 'Based on', value: app.basedOn.label, href: app.basedOn.url })

  const row = (link: Row, lead = false) => <LinkRow key={link.href} {...link} lead={lead} />
  return (
    <ul aria-label={`${app.name}: links and status`}>
      {start.map((link, i) => row(link, i === 0))}
      {!app.repoUrl && app.isPrivateRepo && <TextRow label="Code" value="Private repository" dim />}
      {credits.map((link) => row(link))}
      <TextRow label="Status" value={app.status} />
      <li aria-hidden="true" className="hairline border-t" />
    </ul>
  )
}
