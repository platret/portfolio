import type { App } from '../../content/apps'
import { iconCopy } from '../../content/pictures'
import { monogramOf } from '../../lib/apps'
import { asset } from '../../lib/paths'
import type { IconPlace } from '../../router/iconTravel'
import './app-icon.css'

type Props = {
  app: App
  /** Rendered size in CSS pixels, used for the image's width and height attributes. */
  size: 40 | 48 | 56 | 72 | 96
  /** Tailwind width classes when the tile changes size with the screen: 'w-12 md:w-14'. */
  className?: string
  /** Load at once instead of when it scrolls near the screen. */
  eager?: boolean
  /** Marks an icon that travels between a list and the app's page (router/iconTravel.ts). */
  place?: IconPlace
}

/** The app's icon, or a plate with its initial when it has none.
 *  Decorative everywhere: the app's name is always next to it. */
export function AppIcon({ app, size, className, eager = false, place }: Props) {
  const icon = iconCopy(app)
  return (
    <span
      className={`app-icon ${className ?? ''}`}
      style={className ? undefined : { width: size }}
      data-app={place && app.slug}
      data-place={place}
    >
      {icon ? (
        <img src={asset(icon)} data-margin={app.iconMargin} alt="" width={size} height={size} decoding="async" loading={eager ? 'eager' : 'lazy'} />
      ) : (
        <span className="app-icon__monogram" aria-hidden="true">
          {monogramOf(app)}
        </span>
      )}
    </span>
  )
}
