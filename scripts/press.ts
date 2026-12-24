// Vite plugin: the downloads of the press kit (/press).
//
// - press/<slug>.zip in the build, one per app: its icons, screenshots, share card, film and a text file with
//   everything the page says about it. Made fresh by every build from apps.ts, press.ts and the files in public/, like
//   the sitemap, so a zip is never committed and never older than the page. `npm run dev` makes them when asked.
// - The module 'virtual:press': size and pixels of every download, measured from the files, for the page to show.

import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { crc32 } from 'node:zlib'
import type { Plugin } from 'vite'
import { apps, KIND_LABEL, type App } from '../src/content/apps.ts'
import { pressPage, SITE_ORIGIN } from '../src/content/nav.ts'
import { ogAppPath } from '../src/content/og.ts'
import { kitCaption, kitShots, markFiles, press, pressUse, priceOf, type PressFile, type PressFiles } from '../src/content/press.ts'
import { imageSize } from './image-size.ts'

const pub = (path: string) => join(import.meta.dirname, '..', 'public', path)

function measured(label: string, file: string, name: string): PressFile {
  const path = pub(file)
  if (!existsSync(path)) throw new Error(`press: "${file}" does not exist under public/.`)
  return { label, file, name, bytes: statSync(path).size, ...imageSize(path) }
}

/** A screenshot at twice its size for print, when there is one: images/apps/<slug>/press/ with the same name. The app's
 *  page never loads it. */
export const largeShot = (file: string) => `${dirname(file)}/press/${basename(file)}`
const kitShot = (file: string) => (existsSync(pub(largeShot(file))) ? largeShot(file) : file)

const kitFiles = (app: App): Omit<PressFiles, 'zip'> => {
  const icons = press[app.slug]?.icons ?? (app.icon ? [app.icon] : [])
  return {
    // The pixels stand in the facts beside the label, so two icons are told apart in words.
    icons: icons.map((file, i) => {
      const width = imageSize(pub(file))?.width
      return measured(icons.length === 1 ? 'Icon' : i === 0 ? 'Icon, large' : 'Icon, small', file, `${app.slug}-icon-${width}${extname(file)}`)
    }),
    shots: kitShots(app).map((shot) => measured(kitCaption(app, shot), kitShot(shot.file), `${app.slug}-${basename(shot.file)}`)),
    card: measured('Share card', ogAppPath(app.slug), `${app.slug}-share-card.jpg`),
    film: app.film && { ...measured(`Launch film, ${app.film.length}`, app.film.file, `${app.slug}-film.mp4`), note: press[app.slug]?.filmNote },
  }
}

/** The page's words about one app as plain text, for the zip. */
function kitText(app: App): string {
  const files = kitFiles(app)
  const facts = [
    ['Status', app.status],
    ['Kind', KIND_LABEL[app.kind]],
    ['Platforms', app.platforms.join(', ')],
    ['Price', priceOf(app)],
    ['Website', app.liveUrl],
    ['Download', app.installUrl],
    ['Code', app.repoUrl],
    ...(app.listings ?? []).map((listing) => ['Listed on', `${listing.label}, ${listing.url}`]),
    ['Based on', app.basedOn && `${app.basedOn.label}, ${app.basedOn.url}`],
    ['More', `${SITE_ORIGIN}/apps/${app.slug}`],
  ].filter(([, value]) => value)
  return [
    app.name,
    app.tagline,
    facts.map(([label, value]) => `${label}: ${value}`).join('\n'),
    `SHORT TEXT\n${press[app.slug].short}`,
    `LONG TEXT\n${press[app.slug].long}`,
    `SCREENSHOTS\n${files.shots.map((shot) => `${shot.name}: ${shot.label}`).join('\n')}`,
    ...(files.film?.note ? [`FILM\n${files.film.name}: ${files.film.note}`] : []),
    `USE\n${pressUse.purpose} ${pressUse.care}`,
    `This kit: ${SITE_ORIGIN}${pressPage.to}#${app.slug}`,
  ].join('\n\n') + '\n'
}

/** A zip that only stores: pictures and films do not get smaller. Every entry has the same date, so the same files
 *  always make the same zip. */
export function zip(entries: { name: string; data: Buffer }[]): Buffer {
  const DATE = 0x5c21 // 1 January 2026, as MS-DOS writes it
  const body: Buffer[] = []
  const index: Buffer[] = []
  let at = 0
  for (const { name, data } of entries) {
    const path = Buffer.from(name, 'utf8')
    // The fields both headers share: version 2.0, UTF-8 names, stored, time, date, checksum, both sizes, name length.
    const shared = Buffer.alloc(26)
    shared.writeUInt16LE(20, 0)
    shared.writeUInt16LE(0x0800, 2)
    shared.writeUInt16LE(DATE, 8)
    shared.writeUInt32LE(crc32(data), 10)
    shared.writeUInt32LE(data.length, 14)
    shared.writeUInt32LE(data.length, 18)
    shared.writeUInt16LE(path.length, 22)
    body.push(Buffer.from('PK\x03\x04', 'latin1'), shared, path, data)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(at, 10)
    index.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), shared, tail, path)
    at += 4 + shared.length + path.length + data.length
  }
  const directory = Buffer.concat(index)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(at, 16)
  return Buffer.concat([...body, directory, end])
}

const zipPath = (app: App) => `press/${app.slug}.zip`

function kitZip(app: App): Buffer {
  const { icons, shots, card, film } = kitFiles(app)
  const entry = (folder: string) => (file: PressFile) => ({ name: `${app.slug}/${folder}${file.name}`, data: readFileSync(pub(file.file)) })
  return zip([
    { name: `${app.slug}/${app.slug}.txt`, data: Buffer.from(kitText(app), 'utf8') },
    ...icons.map(entry('icon/')),
    ...shots.map(entry('screenshots/')),
    ...[card, film].filter((file) => file !== undefined).map(entry('')),
  ])
}

/** Every download on the page, measured. */
export function pressFiles(): { kits: Record<string, PressFiles>; mark: PressFile[] } {
  return {
    kits: Object.fromEntries(
      apps.map((app) => [app.slug, { zip: { label: 'Everything', file: zipPath(app), name: `${app.slug}-press-kit.zip`, bytes: kitZip(app).length }, ...kitFiles(app) }]),
    ),
    mark: markFiles.map(({ label, file, name }) => measured(label, file, name)),
  }
}

const VIRTUAL = 'virtual:press'

export function pressKits(): Plugin {
  return {
    name: 'portfolio-press',
    resolveId: (id) => (id === VIRTUAL ? `\0${VIRTUAL}` : undefined),
    load: (id) => (id === `\0${VIRTUAL}` ? `export default ${JSON.stringify(pressFiles())}` : undefined),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const slug = /\/press\/([a-z0-9-]+)\.zip$/.exec(req.url?.split('?')[0] ?? '')?.[1]
        const app = apps.find((item) => item.slug === slug)
        if (!app) return next()
        res.setHeader('Content-Type', 'application/zip')
        res.end(kitZip(app))
      })
    },
    generateBundle() {
      for (const app of apps) this.emitFile({ type: 'asset', fileName: zipPath(app), source: kitZip(app) })
    },
  }
}
