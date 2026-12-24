import { Fragment } from 'react'
import type { App } from '../../content/apps'
import { linkLabel, pagesInLedger, repoLabel } from '../../lib/apps'

const ROW = 'hairline grid min-h-12 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3 border-t py-3.5 text-[0.75rem] xl:gap-6 xl:text-sm'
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

function LinkRow({ label, value, href, className }: { label: string; value: string; href: string; className?: string }) {
  return (
    <li className={className}>
      <a href={href} target="_blank" rel="noreferrer" title={href} data-cursor="hover" className={`${ROW} group -outline-offset-2`}>
        <span className={`${LABEL} transition-[color,border-color] duration-[600ms] ease-out-expo group-hover:text-paper`}>{label}</span>
        <span className="flex min-w-0 items-baseline justify-end gap-2 text-right text-paper">
          <span className="min-w-0 text-balance [overflow-wrap:anywhere]">{breakable(value)}</span>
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
    <li className={ROW}>
      <span className={LABEL}>{label}</span>
      <span className={`min-w-0 text-balance text-right ${dim ? 'text-paper/80' : 'text-paper'}`}>{value}</span>
    </li>
  )
}

/** Where the app can be opened, installed or read. A missing link is simply a missing row;
 *  the status row is always there, so the block is never empty. */
export function LinkLedger({ app }: { app: App }) {
  return (
    <ul aria-label={`${app.name}: links and status`}>
      {app.liveUrl && <LinkRow label="Open" value={linkLabel(app.liveUrl)} href={app.liveUrl} />}
      {app.pages?.map((page) => <LinkRow key={page.url} label={page.label} value={page.value} href={page.url} className={pagesInLedger(app)} />)}
      {app.installUrl && app.installLabel && <LinkRow label="Install" value={app.installLabel} href={app.installUrl} />}
      {app.repoUrl ? <LinkRow label="Code" value={repoLabel(app.repoUrl)} href={app.repoUrl} /> : app.isPrivateRepo ? <TextRow label="Code" value="Private repository" dim /> : null}
      {app.listings?.map((listing) => <LinkRow key={listing.url} label="Listed on" value={listing.label} href={listing.url} />)}
      {app.basedOn && <LinkRow label="Based on" value={app.basedOn.label} href={app.basedOn.url} />}
      <TextRow label="Status" value={app.status} />
      <li aria-hidden="true" className="hairline border-t" />
    </ul>
  )
}
