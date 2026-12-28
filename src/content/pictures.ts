import type { App } from './apps.ts'

// The smaller WebP copies of pictures that are not screenshots: the app icons, the posters of the films and the
// pictures of Alex. (The screenshots' copies are in components/apps/stage.ts.) No React, no DOM and no bundler:
// `npm run shots` draws the copies with this, `npm run check` looks for them, the components link them.
// Every width is at least twice, for a phone up to three times, the width the picture is drawn at.

export type SmallCopy = { from: string; file: string; width: number }

const name = (file: string) => file.split('/').pop()!.replace(/\.\w+$/, '')
/** The copies lie in a folder of their own beside the picture. */
const beside = (file: string, copy: string) => `${file.slice(0, file.lastIndexOf('/'))}/copies/${copy}.webp`

/** The icon for the site: the same pixels as `icon`, a fifth of the size. The PNG stays for the share card. */
export const iconCopy = (app: App): string | undefined => app.icon && beside(app.icon, name(app.icon))
export const iconLargeCopy = (app: App): string | undefined => app.iconLarge && beside(app.iconLarge, name(app.iconLarge))

const POSTER_WIDTHS = { phone: 960, desktop: 1280 }

/** The poster of the app's film. A <video> takes one address and no srcset, so there is one for each layout. */
export const posterCopy = (poster: string, screen: keyof typeof POSTER_WIDTHS): string => beside(poster, `${name(poster)}-${POSTER_WIDTHS[screen]}`)

/** Pictures outside the app folders, with the widths of their copies. The original is the largest choice. */
const OWN: { file: string; width: number; copies: number[] }[] = [
  { file: 'images/alex.webp', width: 830, copies: [480, 640] },
  { file: 'images/alex-portrait.webp', width: 800, copies: [480] },
]

const ownCopy = (file: string, width: number) => beside(file, `${name(file)}-${width}`)

/** One copy of a picture in OWN. */
export function smaller(file: string, width: number): string {
  if (!OWN.some((own) => own.file === file && own.copies.includes(width))) throw new Error(`pictures.ts: "${file}" has no copy ${width} px wide.`)
  return ownCopy(file, width)
}

/** The srcset of a picture in OWN. `url` turns a path under public/ into an address. */
export function ownSet(file: string, url: (path: string) => string): string {
  const own = OWN.find((item) => item.file === file)
  if (!own) throw new Error(`pictures.ts: "${file}" is not in OWN.`)
  return [...own.copies.map((width) => `${url(ownCopy(file, width))} ${width}w`), `${url(file)} ${own.width}w`].join(', ')
}

/** How wide the first picture of a page is drawn. The <img> and its preload (scripts/preload.ts) must say the same,
 *  or the browser fetches two files. */
export const SIZES = { portrait: '80vw', wideShot: '84vw', phoneShot: 'min(58vw, 15rem)' }

/** The copies that belong to one app, for scripts/shots.ts and scripts/check-content.ts. */
export function appCopies(app: App): SmallCopy[] {
  const icon = iconCopy(app)
  const large = iconLargeCopy(app)
  const { film } = app
  return [
    ...(app.icon && icon ? [{ from: app.icon, file: icon, width: 0 }] : []),
    ...(app.iconLarge && large ? [{ from: app.iconLarge, file: large, width: 0 }] : []),
    ...(film ? (['phone', 'desktop'] as const).map((screen) => ({ from: film.poster, file: posterCopy(film.poster, screen), width: POSTER_WIDTHS[screen] })) : []),
  ]
}

export const ownCopies: SmallCopy[] = OWN.flatMap((own) => own.copies.map((width) => ({ from: own.file, file: ownCopy(own.file, width), width })))
