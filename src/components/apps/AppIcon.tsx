import type { App } from '../../content/apps'
import { iconCopy, iconLargeCopy } from '../../content/pictures'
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
  /** Drawn wider than 128 px, or wider than 85 px on a phone, where the small file is soft on a sharp screen. */
  large?: boolean
  /** Load at once instead of when it scrolls near the screen. */
  eager?: boolean
  /** Marks an icon that travels between a list and the app's page (router/iconTravel.ts). */
  place?: IconPlace
}

/** The app's icon, or a plate with its initial when it has none.
 *  Decorative everywhere: the app's name is always next to it. */
export function AppIcon({ app, size, className, large = false, eager = false, place }: Props) {
  const icon = iconCopy(app)
  const sharp = large ? iconLargeCopy(app) : undefined
  return (
    <span
      className={`app-icon ${className ?? ''}`}
      style={className ? undefined : { width: size }}
      data-app={place && app.slug}
      data-place={place}
    >
      {/* The small one lies under the large one and is often here already, so an icon that travels in never lands empty. */}
      {icon && sharp && <img src={asset(icon)} data-margin={app.iconMargin} className="app-icon__first" alt="" decoding="async" loading={eager ? 'eager' : 'lazy'} />}
      {icon ? (
        <img src={asset(sharp ?? icon)} data-margin={app.iconMargin} alt="" width={size} height={size} decoding="async" loading={eager ? 'eager' : 'lazy'} />
      ) : (
        <span className="app-icon__monogram" aria-hidden="true">
          {monogramOf(app)}
        </span>
      )}
    </span>
  )
}
