import type { ReactNode } from 'react'
import type { App } from '../../content/apps'
import { linkLabel } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { Arrow } from '../Arrow'
import CopyField from '../design/CopyField'

// Everything on a button is measured in its type, and the type grows with the page like the name above it.
// Pointed at, every button turns paper: on the orange nothing else changes as clearly, and ink on it stays easy to read.
const ROW = 'flex flex-wrap gap-[0.5em] text-[1rem] lg:gap-[0.6em] lg:text-[clamp(1.0625rem,1.4vw,1.75rem)]'
const BUTTON =
  'tap inline-flex min-h-[3em] items-center gap-[0.45em] whitespace-nowrap rounded-full border-2 border-ink font-semibold tracking-[-0.02em] hover:bg-[#f2f0eb] hover:text-ink lg:gap-[0.55em]'
const LOOK = {
  // The disc stands as far from the end of the button as from its top and foot.
  main: 'bg-ink pl-[1.05em] pr-[calc(0.45em-2px)] text-[#f2f0eb] lg:pl-[1.25em]',
  other: 'px-[0.85em] text-ink lg:px-[1.2em]',
}
const MARK = 'h-[1.05em] w-[1.05em] flex-none'

// The copy field brings its sizes in px: a step larger on a large screen. On the narrowest one Tabbit's command needs the room of the $ before it.
const FIELD =
  "mt-5 hidden xl:block min-[108rem]:[zoom:1.3] [&_.cpf]:w-full [&_.cpf-btn]:after:absolute [&_.cpf-btn]:after:-inset-0.5 [&_.cpf-btn]:after:content-[''] [&_.cpf-btnwrap]:ml-auto [&_.cpf-btnwrap]:flex-none [&_.cpf-cmd]:min-w-0 [&_.cpf-code]:truncate max-[82rem]:[&_.cpf-prompt]:hidden"

type Action = { label: ReactNode; href: string; icon: ReactNode }

/** Open, install, try and read the code, as far as the app has them. The first one is the main button. */
function actionsOf(app: App): Action[] {
  const actions: Action[] = []
  if (app.liveUrl) actions.push({ label: `Open ${linkLabel(app.liveUrl)}`, href: app.liveUrl, icon: <Arrow to="out" className={MARK} /> })
  if (app.installUrl && app.installLabel) actions.push({ label: app.installLabel, href: app.installUrl, icon: <Arrow to="down" className={MARK} /> })
  app.pages?.filter((page) => page.demo).forEach((page) => actions.push({ label: page.value, href: page.url, icon: <Arrow to="out" className={MARK} /> }))
  if (app.repoUrl)
    actions.push({
      // In the smaller row the mark alone says where the code is.
      label: (
        <span>
          Code<span className="max-lg:sr-only"> on GitHub</span>
        </span>
      ),
      href: app.repoUrl,
      icon: <img src={asset('images/marks/github.svg')} alt="" width={20} height={20} className={MARK} />,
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
      className="hit underline decoration-ink/75 decoration-[1.5px] underline-offset-4 transition-[text-decoration-color] duration-200 hover:decoration-ink hover:decoration-[3px] active:opacity-60"
    >
      {children}
      <span className="sr-only">, opens in a new tab</span>
    </a>
  )
}

/** What there is to know about the app and to read on, each with a word that says what it is. The status is always there. */
function factsOf(app: App): { label: string; value: ReactNode }[] {
  const links = (items: { label: string; url: string }[]) =>
    items.map((item, i) => (
      <span key={item.url}>
        {i > 0 && ' and '}
        <TextLink href={item.url}>{item.label}</TextLink>
      </span>
    ))
  const read = app.pages?.filter((page) => !page.demo) ?? []
  return [
    { label: 'Status', value: app.status },
    ...(!app.repoUrl && app.isPrivateRepo ? [{ label: 'Code', value: 'Private repository' }] : []),
    ...(read.length > 0 ? [{ label: 'Read', value: links(read) }] : []),
    ...(app.listings?.length ? [{ label: 'Listed on', value: links(app.listings) }] : []),
    ...(app.basedOn ? [{ label: 'Based on', value: links([app.basedOn]) }] : []),
  ]
}

/** What can be done with the app, under its sentence: the buttons and the command that installs it. Beside them, from
 *  1280 px, its status and the links that are only to read; below that width they follow in a row of their own. */
export function AppActions({ app }: { app: App }) {
  return (
    <div className="grid gap-x-8 gap-y-6 font-sans text-ink xl:grid-cols-12">
      {/* As wide as its buttons, so the command under them ends where they end. */}
      <div className="xl:col-span-9 xl:w-fit">
        <ul aria-label={`Open or get ${app.name}`} className={ROW}>
          {actionsOf(app).map(({ label, href, icon }, i) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer" title={href} data-cursor="hover" className={`${BUTTON} ${i === 0 ? LOOK.main : LOOK.other}`}>
                {label}
                {i === 0 ? <span className="grid h-[2.1em] w-[2.1em] flex-none place-items-center rounded-full bg-[#ff4a17] text-ink">{icon}</span> : icon}
                <span className="sr-only">, opens in a new tab</span>
              </a>
            </li>
          ))}
        </ul>

        {app.installCommand && (
          // A command is read before it is run: only where the whole of it fits.
          <div className={FIELD}>
            <CopyField command={app.installCommand} tone="#ff4a17" label="Copy the Homebrew command" sound={false} autoplay={false} />
          </div>
        )}
      </div>

      <dl className="flex flex-wrap gap-x-6 gap-y-3 text-[1rem] font-medium leading-[1.35] tracking-[-0.01em] lg:gap-x-12 lg:text-[clamp(1rem,1.18vw,1.45rem)] xl:col-span-3 xl:grid xl:content-between xl:gap-y-[0.7em]">
        {factsOf(app).map(({ label, value }) => (
          <div key={label}>
            <dt className="text-[0.875em] text-ink/80">{label}</dt>
            <dd className="text-balance font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
