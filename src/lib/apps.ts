import { apps, SHELVES, SHOWCASE, SHOT_DEFAULT_SIZE, type App, type AppShot } from '../content/apps'

// Helpers around the catalogue in content/apps.ts. No React, no DOM.

export type ShelfDef = (typeof SHELVES)[number]

export const appBySlug = (slug: string): App | undefined => apps.find((app) => app.slug === slug)

export const shelfOf = (app: App): ShelfDef => SHELVES.find((shelf) => (shelf.kinds as readonly string[]).includes(app.kind)) ?? SHELVES[0]

export const shelfById = (id: string | null): ShelfDef | undefined => SHELVES.find((shelf) => shelf.id === id)

export const appsOf = (shelf: ShelfDef): App[] => apps.filter((app) => shelfOf(app) === shelf)

/** Shelves that hold at least one app, in display order. */
export const shelves: ShelfDef[] = SHELVES.filter((shelf) => appsOf(shelf).length > 0)

/** apps sorted by shelf order, stable inside a shelf: the order of the command palette. */
export const orderedApps: App[] = shelves.flatMap(appsOf)

/** Every app in the order of the Apps page: SHOWCASE first, then any app it does not name. */
export const showcaseApps: App[] = [...SHOWCASE.map(appBySlug).filter((app): app is App => app !== undefined), ...orderedApps.filter((app) => !SHOWCASE.includes(app.slug))]

/** Small counts in words, as headings say them: 'Six'. Larger ones stay figures. */
export const countWord = (n: number): string => ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? String(n)

/** The `count` apps after this one in the order of the Apps page, going on at the start after the last. */
export function nextApps(slug: string, count: number): App[] {
  const i = showcaseApps.findIndex((app) => app.slug === slug)
  return Array.from({ length: Math.min(count, showcaseApps.length - 1) }, (_, k) => showcaseApps[(i + 1 + k) % showcaseApps.length])
}

export const monogramOf = (app: App): string => app.monogram ?? app.name.charAt(0).toUpperCase()

/** Pixel size of a screenshot: the declared one, else the default of its frame. */
export const shotSize = (shot: AppShot): { width: number; height: number } =>
  shot.width && shot.height ? { width: shot.width, height: shot.height } : (SHOT_DEFAULT_SIZE[shot.frame] ?? { width: 1440, height: 900 })

/** 'https://platret.github.io/afterdrop/' becomes 'platret.github.io/afterdrop'. */
export function linkLabel(url: string): string {
  try {
    const { hostname, pathname } = new URL(url)
    const path = pathname.replace(/\/+$/, '')
    return hostname.replace(/^www\./, '') + path
  } catch {
    return url
  }
}

/** 'https://github.com/platret/lernspur' becomes 'platret/lernspur'. */
export function repoLabel(url: string): string {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).slice(0, 2).join('/')
  } catch {
    return url
  }
}

/** Tab title of a filtered index: 'iPhone apps', 'Web apps', 'Games', 'Desktop apps', 'Tools'. */
export const shelfTitle = (shelf: ShelfDef): string => (shelf.label.endsWith('s') ? shelf.label : `${shelf.label} apps`)

/** Where the app's own pages (guides, changelog, a demo) are listed. Two rows more make the links at the top taller than
 *  the name beside them until the window is 90rem wide, and would push the first section down. Until then an app with
 *  two such pages has them among the facts further down. Both are class names. */
const crowded = (app: App) => (app.pages?.length ?? 0) > 1
export const pagesInLedger = (app: App) => (crowded(app) ? 'max-[89.99rem]:hidden' : '')
export const pagesInFacts = (app: App) => (crowded(app) ? 'min-[90rem]:hidden' : 'hidden')
