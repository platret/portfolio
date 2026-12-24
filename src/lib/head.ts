import { home, pressPage, SITE_ORIGIN } from '../content/nav'
import { ogAppPath, ogPressPath, ogSitePath, ogUrl } from '../content/og'
import { appBySlug } from './apps'

export type Head = { title: string; description?: string; noindex?: boolean }

function meta(selector: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector)
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  return el
}

function named(attr: 'name' | 'property', key: string, content: string) {
  meta(`meta[${attr}="${key}"]`, () => {
    const el = document.createElement('meta')
    el.setAttribute(attr, key)
    return el
  }).setAttribute('content', content)
}

/** Title, description, canonical and Open Graph for the page at `pathname` (app path, no base).
 *  The canonical always points at alexplatret.com, so the GitHub Pages mirror never competes with it. */
export function setHead(head: Head, pathname: string) {
  const description = head.description ?? home.description
  const url = SITE_ORIGIN + pathname

  document.title = head.title
  named('name', 'description', description)
  named('property', 'og:title', head.title)
  named('property', 'og:description', description)
  named('property', 'og:url', url)

  // The share card: an app page and the press kit have their own, every other page the site's. The built HTML already
  // carries the right one for crawlers (scripts/seo.ts); this keeps it right after navigating.
  const slug = /^\/apps\/([^/]+)$/.exec(pathname)?.[1]
  const image = ogUrl(SITE_ORIGIN, slug && appBySlug(slug) ? ogAppPath(slug) : pathname === pressPage.to ? ogPressPath : ogSitePath)
  named('property', 'og:image', image)
  named('name', 'twitter:image', image)

  meta('link[rel="canonical"]', () => {
    const el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    return el
  }).setAttribute('href', url)

  const robots = document.head.querySelector('meta[name="robots"]')
  if (head.noindex) named('name', 'robots', 'noindex')
  else robots?.remove()
}
