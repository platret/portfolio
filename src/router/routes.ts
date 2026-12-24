import type { ComponentType } from 'react'
import { apps } from '../content/apps'
import { home, nav, pageTitle, pressPage, type NavId, type NavItem } from '../content/nav'
import { appBySlug, shelfById, shelfTitle } from '../lib/apps'
import NotFound from '../pages/NotFound'

export type Params = Record<string, string>
export type PageComponent = ComponentType<{ params: Params }>
export type RouteId = 'home' | 'apps' | 'app' | 'history' | 'competitions' | 'about' | 'press' | 'notfound'
export type RouteHead = { title: string; description?: string; noindex?: boolean }

export type RouteDef = {
  id: RouteId
  /** '/apps/:slug'. A segment that starts with ':' captures. */
  pattern: string
  /** The header item this page belongs to. */
  nav?: NavId
  load: () => PageComponent | Promise<PageComponent>
  /** The same page laid out for a phone (below 768 px). A page without one uses `load` there too. */
  phone?: () => Promise<PageComponent>
  /** false renders the Not found page in place. */
  valid?: (params: Params) => boolean
  head: (params: Params, search: URLSearchParams) => RouteHead
}

const navItem = (id: NavId): NavItem => {
  const item = nav.find((n) => n.id === id)
  if (!item) throw new Error(`No nav item "${id}" in content/nav.ts`)
  return item
}

const navHead = (id: NavId) => {
  const item = navItem(id)
  return (): RouteHead => ({ title: item.title, description: item.description.replace('{n}', String(apps.length)) })
}

/** The index keeps one description; a filtered view names its shelf in the tab title. */
const appsHead = (_params: Params, search: URLSearchParams): RouteHead => {
  const head = navHead('apps')()
  const shelf = shelfById(search.get('kind'))
  return shelf ? { ...head, title: pageTitle(shelfTitle(shelf)) } : head
}

const appHead = (params: Params): RouteHead => {
  const app = appBySlug(params.slug)
  return app ? { title: pageTitle(app.name), description: app.tagline } : { title: pageTitle('Apps') }
}

/** Phones have a layout of their own in src/phone: same address, same content, its own chunk, so neither
 *  side downloads the other one's page. The router picks one and swaps it when the window crosses 768 px.
 *  Not found ships in the entry chunk; every other page, Home included, is its own chunk.
 *  initRouter() loads the first page's chunk before React renders, so no page draws a loading state. */
export const routes: RouteDef[] = [
  {
    id: 'home',
    pattern: '/',
    load: () => import('../pages/Home').then((m) => m.default),
    phone: () => import('../phone/Home').then((m) => m.default),
    head: () => home,
  },
  {
    id: 'apps',
    pattern: '/apps',
    nav: 'apps',
    load: () => import('../pages/Apps').then((m) => m.default),
    phone: () => import('../phone/Apps').then((m) => m.default),
    head: appsHead,
  },
  {
    id: 'app',
    pattern: '/apps/:slug',
    nav: 'apps',
    load: () => import('../pages/AppDetail').then((m) => m.default),
    phone: () => import('../phone/AppPage').then((m) => m.default),
    valid: (params) => Boolean(appBySlug(params.slug)),
    head: appHead,
  },
  {
    id: 'history',
    pattern: '/history',
    nav: 'history',
    load: () => import('../pages/History').then((m) => m.default),
    phone: () => import('../phone/History').then((m) => m.default),
    head: navHead('history'),
  },
  {
    id: 'competitions',
    pattern: '/competitions',
    nav: 'competitions',
    load: () => import('../pages/Competitions').then((m) => m.default),
    phone: () => import('../phone/Competitions').then((m) => m.default),
    head: navHead('competitions'),
  },
  {
    id: 'about',
    pattern: '/about',
    nav: 'about',
    load: () => import('../pages/About').then((m) => m.default),
    phone: () => import('../phone/About').then((m) => m.default),
    head: navHead('about'),
  },
  {
    id: 'press',
    pattern: pressPage.to,
    load: () => import('../pages/Press').then((m) => m.default),
    phone: () => import('../phone/Press').then((m) => m.default),
    head: () => ({ title: pressPage.title, description: pressPage.description.replace('{n}', String(apps.length)) }),
  },
]

export const notFound: RouteDef = {
  id: 'notfound',
  pattern: '*',
  load: () => NotFound,
  head: () => ({ title: pageTitle('Page not found'), noindex: true }),
}

const segments = (path: string) => path.split('/').filter(Boolean)

/** decodeURIComponent that keeps a malformed value ('%E0') as it is instead of throwing. */
export function decode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** Match an app path (base already stripped). No match, or valid() false, gives notFound. */
export function match(pathname: string): { route: RouteDef; params: Params } {
  const parts = segments(pathname)
  for (const route of routes) {
    const pattern = segments(route.pattern)
    if (pattern.length !== parts.length) continue
    const params: Params = {}
    const hit = pattern.every((segment, i) => {
      if (segment.startsWith(':')) {
        params[segment.slice(1)] = decode(parts[i])
        return true
      }
      return segment === parts[i]
    })
    if (!hit) continue
    if (route.valid && !route.valid(params)) return { route: notFound, params }
    return { route, params }
  }
  return { route: notFound, params: {} }
}
