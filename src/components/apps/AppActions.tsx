import type { ReactNode } from 'react'
import type { App } from '../../content/apps'
import { linkLabel } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { Arrow } from '../Arrow'
import CopyField from '../design/CopyField'

// Pointed at, every button turns paper: on the orange nothing else changes as clearly, and ink on it stays easy to read.
// Below 1024 px they are a step smaller, so three of them share a line.
const BUTTON =
  'tap inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-4 text-[1.0625rem] font-semibold tracking-[-0.02em] hover:bg-[#f2f0eb] hover:text-ink lg:min-h-14 lg:gap-2.5 lg:px-6 lg:text-[1.1875rem]'
const LOOK = { main: 'bg-ink text-[#f2f0eb]', other: 'text-ink' }

type Action = { label: ReactNode; href: string; icon: ReactNode }

/** Open, install, try and read the code, as far as the app has them. The first one is the main button. */
function actionsOf(app: App): Action[] {
  const actions: Action[] = []
  if (app.liveUrl) actions.push({ label: `Open ${linkLabel(app.liveUrl)}`, href: app.liveUrl, icon: <Arrow to="out" className="h-5 w-5" /> })
  if (app.installUrl && app.installLabel) actions.push({ label: app.installLabel, href: app.installUrl, icon: <Arrow to="down" className="h-5 w-5" /> })
  app.pages?.filter((page) => page.demo).forEach((page) => actions.push({ label: page.value, href: page.url, icon: <Arrow to="out" className="h-5 w-5" /> }))
  if (app.repoUrl)
    actions.push({
      // In the smaller row the mark alone says where the code is.
      label: (
        <span>
          Code<span className="max-lg:sr-only"> on GitHub</span>
        </span>
      ),
      href: app.repoUrl,
      icon: <img src={asset('images/marks/github.svg')} alt="" width={20} height={20} className="h-5 w-5 flex-none" />,
    })
  return actions
}

/** One of the smaller links. As high as a finger, though only its words are underlined. */
function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      data-cursor="hover"
      className="inline-flex min-h-11 items-center underline decoration-ink/45 decoration-[1.5px] underline-offset-4 transition-[text-decoration-color] duration-200 hover:decoration-ink hover:decoration-[3px] active:opacity-60"
    >
      {children}
      <span className="sr-only">, opens in a new tab</span>
    </a>
  )
}

/** What can be done with the app, under its sentence: the buttons, the command that installs it, then its status
 *  and the links that are only to read. What an app does not have is left out; the status is always there. */
export function AppActions({ app }: { app: App }) {
  const toRead = app.pages?.filter((page) => !page.demo) ?? []
  const { listings = [], basedOn } = app
  const privateCode = !app.repoUrl && app.isPrivateRepo

  return (
    <div className="font-sans text-ink">
      <ul aria-label={`Open or get ${app.name}`} className="flex flex-wrap gap-2.5 lg:gap-3">
        {actionsOf(app).map(({ label, href, icon }, i) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noreferrer" title={href} data-cursor="hover" className={`${BUTTON} ${i === 0 ? LOOK.main : LOOK.other}`}>
              {label}
              {icon}
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </li>
        ))}
      </ul>

      {app.installCommand && (
        // The field is as wide as its command, and a command is read before it is run: only where the whole of it fits.
        <div className="mt-5 hidden xl:block [&_.cpf]:max-w-full [&_.cpf-btn]:after:absolute [&_.cpf-btn]:after:-inset-0.5 [&_.cpf-btn]:after:content-[''] [&_.cpf-btnwrap]:flex-none [&_.cpf-cmd]:min-w-0 [&_.cpf-code]:truncate">
          <CopyField command={app.installCommand} tone="#ff4a17" label="Copy the Homebrew command" sound={false} autoplay={false} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-baseline gap-x-7 text-[1.0625rem] font-medium leading-[1.4] tracking-[-0.01em]">
        <p className="flex min-h-11 items-center font-semibold">
          <span className="sr-only">Status: </span>
          {app.status}
        </p>
        {(privateCode || toRead.length > 0 || listings.length > 0 || basedOn) && (
          <ul aria-label={`More about ${app.name}`} className="flex flex-wrap items-baseline gap-x-7">
            {privateCode && <li className="flex min-h-11 items-center">Private repository</li>}
            {toRead.map((page) => (
              <li key={page.url}>
                <TextLink href={page.url}>{page.label}</TextLink>
              </li>
            ))}
            {listings.length > 0 && (
              <li>
                Listed on{' '}
                {listings.map((listing, i) => (
                  <span key={listing.url}>
                    {i > 0 && ' and '}
                    <TextLink href={listing.url}>{listing.label}</TextLink>
                  </span>
                ))}
              </li>
            )}
            {basedOn && (
              <li>
                Based on <TextLink href={basedOn.url}>{basedOn.label}</TextLink>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
