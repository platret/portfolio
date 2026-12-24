import { useEffect } from 'react'
import { KindFilter } from '../components/apps/KindFilter'
import { apps } from '../content/apps'
import { useFadeOnChange } from '../hooks/useFadeOnChange'
import { appsOf, countWord, shelfById, showcaseApps } from '../lib/apps'
import { navigate, useRoute } from '../router/router'
import { AppEntry } from './AppEntry'
import { PhoneHead } from './ui'
import { PAPER, usePageGround } from './usePageGround'

export default function Apps() {
  usePageGround(PAPER)
  const { search } = useRoute()
  const kind = search.get('kind')
  const current = shelfById(kind)
  const shown = current ? showcaseApps.filter((app) => appsOf(current).includes(app)) : showcaseApps
  const list = useFadeOnChange<HTMLUListElement>(current?.id)

  // An unknown ?kind= shows everything; the address is corrected to match.
  useEffect(() => {
    if (kind !== null && !current) void navigate('/apps', { replace: true, scroll: false })
  }, [kind, current])

  return (
    <div className="phone ground-paper min-h-svh pb-14">
      <PhoneHead title={`${countWord(apps.length)} apps.`}>
        <p>Some are finished, some are still prototypes. Each one says which. Tap one to open it.</p>
      </PhoneHead>
      {/* The row slides sideways: a pill the keyboard reaches is brought fully into view. */}
      <div className="phone-filter mt-6" onFocus={(e) => (e.target as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' })}>
        <KindFilter current={current} />
      </div>
      <ul ref={list} className="mt-7 space-y-14 px-4">
        {shown.map((app, i) => (
          <li key={app.slug}>
            <AppEntry app={app} eager={i === 0} level={2} />
          </li>
        ))}
      </ul>
    </div>
  )
}
