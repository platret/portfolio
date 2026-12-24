import type { AppShot, Staged } from '../../content/apps.ts'

// Which screenshots AppStage shows, and the smaller copies every screenshot is served from. No React, no DOM
// and no bundler: `npm run shots` draws the copies with this, `npm run check` looks for them, AppStage and the
// strips link them. The full file is only for the viewer (ShotViewer) and for the link to the image itself.

/** The app's pictures on a stage: a wide `cover`, with the last phone in front of it when there is one;
 *  or no cover and up to three phones. `first` takes the one for small cards, card.small or the first wide screenshot, instead of card.cover. */
export function stageShots(app: Staged, first = false): { cover?: AppShot; phones: AppShot[] } {
  const chosen = app.screenshots.find((shot) => shot.file === (first ? app.card.small : app.card.cover))
  const cover = chosen ?? app.screenshots.find((shot) => shot.frame !== 'phone')
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone')
  return cover && cover.frame !== 'phone' ? { cover, phones: phones.slice(-1) } : { phones: phones.slice(0, 3) }
}

/** Copy widths in pixels: at least twice the width a picture is drawn at. A phone is drawn up to 248 px wide, and
 *  three times that for the sharpest phones; a window from 326 px on a phone to about 1000 px. */
const COPY_WIDTHS = { phone: [500, 750], wide: [720, 1080, 1440, 1600] }

export type ShotCopy = { file: string; width: number }

/** The WebP copies of a screenshot that is `width` pixels wide, smallest first. Never wider than the screenshot
 *  itself: one that is narrower than the widest copy gets its last copy at its own width. They lie in `copies/` beside it. */
export function copiesOf(shot: AppShot, width: number): ShotCopy[] {
  const [, folder, name] = /^(.*)\/([^/]+)\.\w+$/.exec(shot.file)!
  const widths = COPY_WIDTHS[shot.frame === 'phone' ? 'phone' : 'wide'].map((w) => Math.min(w, width))
  return [...new Set(widths)].map((w) => ({ file: `${folder}/copies/${name}-${w}.webp`, width: w }))
}

/** The srcset of those copies. `url` turns a path under public/ into an address. */
export const copySet = (copies: ShotCopy[], url: (path: string) => string): string => copies.map((copy) => `${url(copy.file)} ${copy.width}w`).join(', ')

type Size = { width: number; height: number }

/** The width a frame of a strip (ShotStrip) is drawn at, for the browser to pick a copy by: the sums index.css does.
 *  scripts/preload.ts asks for the first picture of a page with the same words. */
export function stripSizes(shots: Size[], i: number, wide: boolean, column = false): string {
  if (!wide) return 'clamp(200px, 16.5vw, 248px)'
  if (shots.length === 1) return 'min(68rem, 94vw)'
  const aspect = shots[i].width / shots[i].height
  const ratio = Math.min(...shots.map((shot) => shot.height / shot.width))
  return `min(calc(${column ? 'min(44rem, 46vw)' : 'min(60rem, 74vw)'} * ${(ratio * aspect).toFixed(3)}), ${(40 * aspect).toFixed(1)}rem)`
}
