import { apps } from '../../content/apps'
import { appsOf, shelves, type ShelfDef } from '../../lib/apps'
import { Link } from '../../router/router'

/** All, then one pill per shelf that holds apps, each with its count. A choice replaces
 *  the URL (?kind=): no history entry, no scroll, no focus move. */
export function KindFilter({ current }: { current: ShelfDef | undefined }) {
  const items = [
    { id: undefined as string | undefined, label: 'All', count: apps.length },
    ...shelves.map((shelf) => ({ id: shelf.id as string | undefined, label: shelf.label, count: appsOf(shelf).length })),
  ]

  return (
    <nav aria-label="Filter apps by kind" className="min-w-0 font-sans">
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const on = item.id === current?.id
          return (
            <li key={item.label}>
              <Link
                to={item.id ? `/apps?kind=${item.id}` : '/apps'}
                replace
                scroll={false}
                aria-current={on ? 'true' : undefined}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[0.95rem] font-medium transition-colors duration-300 ${on ? 'bg-ink text-[#f2f0eb]' : 'bg-ink/[0.07] text-ink hover:bg-ink/[0.14]'}`}
              >
                {item.label} <span className={`tabular-nums ${on ? 'opacity-70' : 'opacity-65'}`}>{item.count}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="sr-only" role="status">
        {current ? `Showing ${appsOf(current).length} of ${apps.length} apps: ${current.label}` : `Showing all ${apps.length} apps`}
      </p>
    </nav>
  )
}
