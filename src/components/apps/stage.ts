import type { App, AppShot } from '../../content/apps.ts'

// Which screenshots AppStage shows, and the smaller copies it serves them from. No React, no DOM and
// no bundler: `npm run shots` draws the copies with this, `npm run check` looks for them, AppStage links them.

/** The app's pictures on a stage: a wide `cover`, with the last phone in front of it when there is one;
 *  or no cover and up to three phones. `first` takes the first wide screenshot instead of card.cover. */
export function stageShots(app: App, first = false): { cover?: AppShot; phones: AppShot[] } {
  const chosen = first ? undefined : app.screenshots.find((shot) => shot.file === app.card.cover)
  const cover = chosen ?? app.screenshots.find((shot) => shot.frame !== 'phone')
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone')
  return cover && cover.frame !== 'phone' ? { cover, phones: phones.slice(-1) } : { phones: phones.slice(0, 3) }
}

/** Every screenshot of an app that some stage shows. */
export function stagedShots(app: App): AppShot[] {
  const shots = [stageShots(app), stageShots(app, true)].flatMap(({ cover, phones }) => (cover ? [cover, ...phones] : phones))
  return [...new Set(shots)]
}

/** Copy widths in pixels. A phone is drawn at most 224 px wide, a window from 326 to about 1000 px: twice that is sharp. */
const COPY_WIDTHS = { phone: [480], wide: [720, 1080, 1440] }

export type ShotCopy = { file: string; width: number }

/** The WebP copies of a screenshot that is `width` pixels wide, smallest first. Never wider than the screenshot itself. */
export function copiesOf(app: App, shot: AppShot, width: number): ShotCopy[] {
  const name = shot.file.split('/').pop()!.replace(/\.\w+$/, '')
  return COPY_WIDTHS[shot.frame === 'phone' ? 'phone' : 'wide']
    .filter((w) => w <= width)
    .map((w) => ({ file: `images/apps/${app.slug}/copies/${name}-${w}.webp`, width: w }))
}
