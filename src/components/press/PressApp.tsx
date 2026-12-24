import type { CSSProperties, ReactNode } from 'react'
import files from 'virtual:press'
import type { App, AppShot } from '../../content/apps'
import { fileFacts, kitCaption, kitShots, press, priceOf, type PressFile } from '../../content/press'
import { useIsMobile } from '../../hooks/useIsTouch'
import { linkLabel, repoLabel, shotSize } from '../../lib/apps'
import { asset } from '../../lib/paths'
import { Link } from '../../router/router'
import { AppIcon } from '../apps/AppIcon'
import { copiesOf, copySet } from '../apps/stage'
import { Arrow } from '../Arrow'
import { CopyText } from './CopyText'
import { FileRows } from './FileRows'

type Fact = { label: string; value: string; href?: string; to?: string }

/** What a writer looks up, in the words of apps.ts. A fact the app does not state has no row. */
function factsOf(app: App): Fact[] {
  const price = priceOf(app)
  return [
    { label: 'Status', value: app.status },
    { label: app.platforms.length === 1 ? 'Platform' : 'Platforms', value: app.platforms.join(', ') },
    ...(price ? [{ label: 'Price', value: price }] : []),
    ...(app.liveUrl ? [{ label: 'Website', value: linkLabel(app.liveUrl), href: app.liveUrl }] : []),
    ...(app.installUrl ? [{ label: 'Download', value: app.installLabel ?? linkLabel(app.installUrl), href: app.installUrl }] : []),
    ...(app.repoUrl ? [{ label: 'Code', value: repoLabel(app.repoUrl), href: app.repoUrl }] : []),
    ...(app.listings ?? []).map((listing) => ({ label: 'Listed on', value: listing.label, href: listing.url })),
    ...(app.basedOn ? [{ label: 'Based on', value: app.basedOn.label, href: app.basedOn.url }] : []),
    { label: 'More', value: `The ${app.name} page`, to: `/apps/${app.slug}` },
  ]
}

function Facts({ app }: { app: App }) {
  return (
    <dl className="press-facts">
      {factsOf(app).map((fact) => (
        <div key={fact.label + fact.value}>
          <dt>{fact.label}</dt>
          <dd>
            {fact.href ? (
              <a href={fact.href} target="_blank" rel="noreferrer" data-cursor="hover" className="press-link hit">
                {fact.value}
                <span className="sr-only">, opens in a new tab</span>
              </a>
            ) : fact.to ? (
              <Link to={fact.to} data-cursor="hover" className="press-link hit">
                {fact.value}
              </Link>
            ) : (
              fact.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The picture whole, in its own shape, then its caption, then the link that saves the original file. The link covers the
 *  picture as well (press.css). The caption stays outside it, so it can be selected and pasted. */
function Shot({ app, shot, file }: { app: App; shot: AppShot; file: PressFile }) {
  const { width, height } = shotSize(shot)
  const copies = copiesOf(app, shot, width)
  const phone = shot.frame === 'phone'
  return (
    <li style={{ '--shape': `${width} / ${height}` } as CSSProperties}>
      <div className="press-shot__frame" data-phone={phone}>
        <img
          src={asset(copies[0].file)}
          srcSet={copySet(copies, asset)}
          sizes={phone ? '(min-width: 64rem) 15vw, (min-width: 48rem) 22vw, 44vw' : '(min-width: 64rem) 31vw, (min-width: 48rem) 45vw, 92vw'}
          alt={shot.alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
        />
      </div>
      <p className="press-shot__caption">{kitCaption(app, shot)}</p>
      <a href={asset(file.file)} download={file.name} data-cursor="hover" className="press-shot">
        <span>
          <span className="sr-only">Download: {file.label} </span>
          {fileFacts(file)}
        </span>
        <Arrow to="down" className="h-4 w-4" />
      </a>
    </li>
  )
}

/** One app's kit: its card with the zip and the facts on the left, texts and files on the right, `children` under them.
 *  On a phone the texts come straight after the card, and the facts after them. */
export function PressApp({ app, children }: { app: App; children?: ReactNode }) {
  const phone = useIsMobile()
  const kit = files.kits[app.slug]
  const text = press[app.slug]
  const shots = kitShots(app)
  const groups = [shots.filter((shot) => shot.frame !== 'phone'), shots.filter((shot) => shot.frame === 'phone')].filter((group) => group.length > 0)
  if (shots[0]?.frame === 'phone') groups.reverse()

  return (
    <article id={app.slug} aria-labelledby={`${app.slug}-name`} className="press-app">
      <div className="press-app__side">
        <div className="press-card" data-light={app.card.light} style={{ backgroundColor: app.card.tint }}>
          <AppIcon app={app} size={72} className="w-[4.5rem]" />
          <h2 id={`${app.slug}-name`} className="press-card__name">
            {app.name}
          </h2>
          <p className="press-card__line">{app.tagline}</p>
          <a href={asset(kit.zip.file)} download={kit.zip.name} data-cursor="hover" className="press-zip tap">
            <span>
              Download everything<span className="sr-only"> about {app.name}</span>
            </span>
            <span className="press-zip__facts">{fileFacts(kit.zip)}</span>
            <Arrow to="down" className="h-5 w-5" />
          </a>
        </div>
        {!phone && <Facts app={app} />}
      </div>

      <div className="press-app__main">
        <CopyText title="One line" app={app.name} text={app.tagline} large />
        <CopyText title="Short text" app={app.name} text={text.short} large />
        <CopyText title="Long text" app={app.name} text={text.long} />
        {phone && <Facts app={app} />}
        <div>
          <h3 className="label">
            {shots.length === 1 ? 'Screenshot' : 'Screenshots'}
            <span className="press-quiet">
              , {phone ? 'tap' : 'press'} {shots.length === 1 ? 'it' : 'one'} to download
            </span>
          </h3>
          {groups.map((group) => (
            <ul key={group[0].file} className="press-shots" data-phones={group[0].frame === 'phone'} data-count={group.length}>
              {group.map((shot) => (
                <Shot key={shot.file} app={app} shot={shot} file={kit.shots[shots.indexOf(shot)]} />
              ))}
            </ul>
          ))}
        </div>
        <div>
          <h3 className="label">
            {app.film ? 'Icon, share card and film' : 'Icon and share card'}
          </h3>
          <FileRows label={`${app.name}: files`} files={[...kit.icons, kit.card, ...(kit.film ? [kit.film] : [])]} />
        </div>
        {children}
      </div>
    </article>
  )
}
