import { useEffect, useRef, useState } from 'react'
import TabsGlide from '../design/TabsGlide'
import { apps } from '../../content/apps'
import { appsOf, shelves, type ShelfDef } from '../../lib/apps'
import { navigate } from '../../router/router'

/** All, then one tab per shelf that holds apps: Construct Design's Tabs glide. A choice replaces
 *  the URL (?kind=): no history entry, no scroll, no focus move. Under the tabs, the count. */
export function KindFilter({ current }: { current: ShelfDef | undefined }) {
  const items = [
    { id: null as string | null, label: 'All', count: apps.length, noun: 'apps in all' },
    ...shelves.map((shelf) => ({ id: shelf.id as string | null, label: shelf.label, count: appsOf(shelf).length, noun: `${shelf.label.toLowerCase()} ${appsOf(shelf).length === 1 ? 'app' : 'apps'}` })),
  ]
  const index = Math.max(0, items.findIndex((item) => item.id === (current?.id ?? null)))

  // The tabs keep their own state. When the address changes from outside (a breadcrumb), they start over.
  const chosen = useRef(index)
  const [key, setKey] = useState(0)
  useEffect(() => {
    if (chosen.current !== index) {
      chosen.current = index
      setKey((k) => k + 1)
    }
  }, [index])

  return (
    <>
      <div className="apps-tabs font-sans">
        <TabsGlide
          key={key}
          label="Filter apps by kind"
          defaultIndex={index}
          tone="#0b0b0b"
          autoplay={false}
          sound={false}
          onChange={(i) => {
            chosen.current = i
            const id = items[i].id
            void navigate(id ? `/apps?kind=${id}` : '/apps', { replace: true, scroll: false })
          }}
          tabs={items.map((item) => ({
            label: item.label,
            content: (
              <div className="tg-big">
                <div className="tg-fig">
                  {item.count} <small>{item.id ? item.label : 'apps'}</small>
                </div>
                <div className="tg-note">{item.id ? `${item.count} of ${apps.length}` : 'Finished and rough, side by side'}</div>
              </div>
            ),
          }))}
        />
      </div>
      <p className="sr-only" role="status">
        {current ? `Showing ${appsOf(current).length} of ${apps.length} apps: ${current.label}` : `Showing all ${apps.length} apps`}
      </p>
    </>
  )
}
