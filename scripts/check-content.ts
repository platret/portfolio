// Checks the content files against the files in public/ before every build.
// Run with `npm run check` (Node 22.18 or later runs this TypeScript file directly).
// A mistyped image path would otherwise fail silently: the hosts answer unknown paths with index.html.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { copiesOf } from '../src/components/apps/stage.ts'
import { MAGIC, VERSION } from '../src/components/globe/format.ts'
import type { AtlasHeader } from '../src/components/globe/format.ts'
import { BAKED_HASH, LABEL_POINTS } from '../src/components/globe/points.ts'
import { apps, SHOT_DEFAULT_SIZE, SHOWCASE, SPOTLIGHT, type AppShot } from '../src/content/apps.ts'
import { competitions, programme } from '../src/content/competitions.ts'
import { hackathon } from '../src/content/hackathon.ts'
import { chapters, history } from '../src/content/history.ts'
import { movedPages, nav, pressPage } from '../src/content/nav.ts'
import { ogAppPath, ogPressPath, ogSitePath } from '../src/content/og.ts'
import { appCopies, ownCopies, type SmallCopy } from '../src/content/pictures.ts'
import { kitShots, markFiles, MAX_KIT_SHOTS, press, wordCount } from '../src/content/press.ts'
import { site } from '../src/content/site.ts'
import { places, travelHash } from '../src/content/travel.ts'
import { imageSize } from './image-size.ts'
import { largeShot } from './press.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = (path: string) => join(root, 'public', path)

const errors: string[] = []
const warnings: string[] = []

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const SYNC_DUPLICATE = / \d+\.[a-z0-9]+$/i
const MAX_TAGLINE = 80
const MAX_FEATURED = 8
const MAX_ICON_BYTES = 60 * 1024
const MAX_ICON_WIDTH = 256
const LARGE_ICON_WIDTH = 512
const TOLERANCE = 2

/** Fingerprints of the pictures the smaller copies were drawn from. Written by `npm run shots`. */
const SHOTS = 'Run `npm run shots` and commit public/images/ and scripts/shots.json.'
const drawnFrom = JSON.parse(readFileSync(join(root, 'scripts/shots.json'), 'utf8')) as Record<string, string>

function checkFile(owner: string, field: string, path: string): boolean {
  if (SYNC_DUPLICATE.test(path)) {
    errors.push(`${owner}: ${field} "${path}" looks like an iCloud sync duplicate. Point it at the original file.`)
    return false
  }
  if (!existsSync(pub(path))) {
    errors.push(`${owner}: ${field} "${path}" does not exist under public/.`)
    return false
  }
  return true
}

const fingerprint = (path: string) => createHash('sha256').update(readFileSync(pub(path))).digest('hex').slice(0, 16)

/** The copies of icons, posters and portraits (content/pictures.ts): there, and drawn from the picture as it is now. */
function checkCopies(owner: string, copies: SmallCopy[]) {
  for (const copy of copies) {
    if (!existsSync(pub(copy.from))) continue // Reported where the picture itself is checked.
    if (!existsSync(pub(copy.file))) errors.push(`${owner}: "${copy.from}" has no copy "${copy.file}". ${SHOTS}`)
    else if (drawnFrom[copy.from] !== fingerprint(copy.from)) errors.push(`${owner}: "${copy.from}" has changed since "${copy.file}" was drawn. ${SHOTS}`)
  }
}

/** Screenshots on an app's page or on a stage: described, there, the size they say, and with copies of the picture as it is now. */
function checkShots(who: string, shots: AppShot[]) {
  shots.forEach((shot, i) => {
    const where = `${who}, screenshot ${i + 1}`
    if (!shot.alt.trim()) errors.push(`${where}: alt is empty. Say in one sentence what is on the screen.`)
    if ((shot.width === undefined) !== (shot.height === undefined)) errors.push(`${where}: set both width and height, or neither.`)
    if (shot.video !== undefined) {
      if (shot.frame !== 'browser') errors.push(`${where}: video works in a 'browser' frame only.`)
      if (!shot.video.endsWith('.mp4')) errors.push(`${where}: video must be an MP4 (H.264), so Safari plays it.`)
      checkFile(where, 'video', shot.video)
    }
    if (!checkFile(where, 'file', shot.file)) return

    const real = imageSize(pub(shot.file))
    if (!real) {
      errors.push(`${where}: "${shot.file}" is not a PNG or JPEG.`)
      return
    }
    const expected = shot.width && shot.height ? { width: shot.width, height: shot.height } : SHOT_DEFAULT_SIZE[shot.frame]
    if (!expected) {
      errors.push(`${where}: frame '${shot.frame}' needs a size. Add width: ${real.width}, height: ${real.height}.`)
    } else if (Math.abs(expected.width - real.width) > TOLERANCE || Math.abs(expected.height - real.height) > TOLERANCE) {
      errors.push(`${where}: "${shot.file}" is ${real.width} x ${real.height}, not ${expected.width} x ${expected.height}. Add width: ${real.width}, height: ${real.height}.`)
    }
  })

  // The smaller copies the strips and AppStage serve. A stale one would show the old screenshot, a missing one nothing.
  for (const shot of shots) {
    const real = existsSync(pub(shot.file)) ? imageSize(pub(shot.file)) : null
    if (!real) continue // Reported above.
    const missing = copiesOf(shot, real.width).filter((copy) => !existsSync(pub(copy.file)))
    if (missing.length) errors.push(`${who}: "${shot.file}" has no copy ${missing.map((copy) => `${copy.width} px`).join(', ')} wide. ${SHOTS}`)
    else if (drawnFrom[shot.file] !== fingerprint(shot.file)) errors.push(`${who}: "${shot.file}" has changed since its smaller copies were drawn. ${SHOTS}`)
  }
}

// Apps

const slugs = new Set<string>()
const ranks = new Map<number, string>()
const competitionIds = new Set<string>(competitions.map((competition) => competition.id))

for (const app of apps) {
  const who = `apps.ts, ${app.slug || app.name}`

  if (!SLUG.test(app.slug)) errors.push(`${who}: slug "${app.slug}" must be lowercase letters, digits and single hyphens.`)
  if (slugs.has(app.slug)) errors.push(`${who}: slug "${app.slug}" is used twice.`)
  slugs.add(app.slug)

  if (app.tagline.length > MAX_TAGLINE) errors.push(`${who}: tagline is ${app.tagline.length} characters, the limit is ${MAX_TAGLINE}.`)
  if (!app.description.trim()) errors.push(`${who}: description is empty.`)
  if (!/^\d{4}$/.test(app.year)) errors.push(`${who}: year "${app.year}" must be four digits.`)
  if (!app.status.trim()) errors.push(`${who}: status is empty.`)
  if (app.highlights.length < 3 || app.highlights.length > 5) errors.push(`${who}: has ${app.highlights.length} highlights, write three to five.`)
  if (app.installUrl && !app.installLabel) errors.push(`${who}: installUrl is set without installLabel.`)
  if (app.installCommand !== undefined) {
    if (!app.installUrl) errors.push(`${who}: installCommand is set without installUrl.`)
    if (!/^brew \S.*\S$/.test(app.installCommand)) errors.push(`${who}: installCommand must be one line that starts with "brew ". Join several commands with " && ".`)
  }
  if (app.isPrivateRepo && app.repoUrl) errors.push(`${who}: isPrivateRepo is true but repoUrl is set. A private repository gets no link.`)
  if (app.competition && !competitionIds.has(app.competition)) errors.push(`${who}: competition "${app.competition}" is not an id in competitions.ts.`)

  if (app.featured !== undefined) {
    if (!Number.isInteger(app.featured) || app.featured < 1 || app.featured > MAX_FEATURED) {
      errors.push(`${who}: featured must be a whole number from 1 to ${MAX_FEATURED}.`)
    } else if (ranks.has(app.featured)) {
      errors.push(`${who}: featured ${app.featured} is already taken by ${ranks.get(app.featured)}.`)
    } else {
      ranks.set(app.featured, app.slug)
    }
  }

  if (app.icon && checkFile(who, 'icon', app.icon)) {
    const bytes = statSync(pub(app.icon)).size
    const size = imageSize(pub(app.icon))
    if (bytes > MAX_ICON_BYTES) warnings.push(`${who}: icon is ${Math.round(bytes / 1024)} kB. Resize it: sips -Z 256 "public/${app.icon}"`)
    if (size && size.width > MAX_ICON_WIDTH) warnings.push(`${who}: icon is ${size.width} px wide. Resize it: sips -Z 256 "public/${app.icon}"`)
  }

  if (app.iconLarge && checkFile(who, 'iconLarge', app.iconLarge)) {
    const size = imageSize(pub(app.iconLarge))
    if (size && (size.width !== LARGE_ICON_WIDTH || size.height !== LARGE_ICON_WIDTH)) errors.push(`${who}: iconLarge is ${size.width} x ${size.height}, not ${LARGE_ICON_WIDTH} x ${LARGE_ICON_WIDTH}.`)
  }

  if (!/^#[0-9a-f]{6}$/.test(app.card.tint)) errors.push(`${who}: card.tint "${app.card.tint}" must be a six-digit hex colour.`)
  for (const key of ['cover', 'small'] as const) {
    const file = app.card[key]
    if (file && !app.screenshots.some((shot) => shot.file === file)) errors.push(`${who}: card.${key} "${file}" is not one of its screenshots.`)
  }
  const captions = app.screenshots.filter((shot) => shot.caption?.trim()).length
  if (captions > 0 && captions < app.screenshots.length) errors.push(`${who}: ${captions} of its ${app.screenshots.length} screenshots have a caption. Give all of them one, or none.`)

  if (!existsSync(pub(ogAppPath(app.slug)))) errors.push(`${who}: no share card. Draw it: npm run og -- ${app.slug}`)

  if (app.film) {
    const where = `${who}, film`
    if (!app.film.alt.trim()) errors.push(`${where}: alt is empty. Say in one sentence what the film shows.`)
    if (!app.film.file.endsWith('.mp4')) errors.push(`${where}: file must be an MP4 (H.264 + AAC), so Safari plays it.`)
    checkFile(where, 'file', app.film.file)
    if (checkFile(where, 'poster', app.film.poster)) {
      const real = imageSize(pub(app.film.poster))
      if (!real) errors.push(`${where}: poster is not a PNG or JPEG.`)
      else if (Math.abs(real.width - app.film.width) > TOLERANCE || Math.abs(real.height - app.film.height) > TOLERANCE) {
        errors.push(`${where}: poster is ${real.width} x ${real.height}, the film says ${app.film.width} x ${app.film.height}.`)
      }
    }
  }
  app.pages?.forEach((page) => {
    if (!page.label.trim() || !page.value.trim()) errors.push(`${who}: one of its pages has no label or no words to press.`)
    if (!/^https:\/\//.test(page.url)) errors.push(`${who}: page "${page.label}" needs an https:// address.`)
  })
  if (app.pages && app.pages.length > 2) errors.push(`${who}: has ${app.pages.length} pages, list two at most.`)
  app.listings?.forEach((listing) => {
    if (!/^https:\/\//.test(listing.url)) errors.push(`${who}: listing "${listing.label}" needs an https:// address.`)
  })

  checkShots(who, app.screenshots)
  checkCopies(who, appCopies(app))
}
checkCopies('pictures.ts', ownCopies)

if (!existsSync(pub(ogSitePath))) errors.push('The site share card is missing. Draw it: npm run og')

for (const slug of SHOWCASE) {
  if (!slugs.has(slug)) errors.push(`apps.ts: SHOWCASE lists "${slug}", which is not the slug of an app.`)
}
if (!apps.find((app) => app.slug === SPOTLIGHT)?.film) errors.push(`apps.ts: SPOTLIGHT "${SPOTLIGHT}" must be the slug of an app with a film.`)
if (new Set(SHOWCASE).size !== SHOWCASE.length) errors.push('apps.ts: SHOWCASE lists an app twice.')
if (ranks.size > MAX_FEATURED) errors.push(`apps.ts: ${ranks.size} apps are featured, the home page shows ${MAX_FEATURED}.`)

// Competitions

for (const competition of competitions) {
  const app = competition.block?.app
  if (app && !slugs.has(app)) errors.push(`competitions.ts, ${competition.id}: block.app "${app}" is not a slug in apps.ts.`)
}

// Other images named in the content files

checkFile('hackathon.ts', 'photo.file', hackathon.photo.file)
checkFile('hackathon.ts', 'photo.small', hackathon.photo.small)
for (const [name, stage] of Object.entries(hackathon.stages)) checkShots(`hackathon.ts, ${name}`, stage.screenshots)
checkFile('site.ts', 'portrait.src', site.portrait.src)

// Internal links written in the content files. A typo would quietly render the Not found page.

const pages = new Set<string>(['/', ...nav.map((item) => item.to), pressPage.to])
/** Anchors each page has, besides #main and #contact, which every page has. */
const anchors: Record<string, Set<string>> = {
  '/': new Set(['intro']),
  '/competitions': new Set<string>([...competitionIds, programme.id]),
  '/about': new Set(['now', 'travel']),
}

function checkLink(owner: string, to: string | undefined) {
  if (!to) return
  const [path, hash] = to.split('#')
  if (path.startsWith('/apps/')) {
    if (!slugs.has(path.slice('/apps/'.length))) errors.push(`${owner}: link "${to}" points at an app that is not in apps.ts.`)
  } else if (!pages.has(path)) {
    errors.push(`${owner}: link "${to}" is not a page. Pages: ${[...pages].join(', ')}, /apps/<slug>.`)
    return
  }
  if (hash && hash !== 'main' && hash !== 'contact' && !anchors[path]?.has(hash)) {
    errors.push(`${owner}: link "${to}" points at an anchor that does not exist on ${path}.`)
  }
}

history.forEach((item) => {
  checkLink(`history.ts, ${item.title}`, item.to)
  if (item.app && !slugs.has(item.app)) errors.push(`history.ts, ${item.title}: app "${item.app}" is not a slug in apps.ts.`)
  if (!chapters[item.year]) errors.push(`history.ts, ${item.title}: chapters has no line for ${item.year}.`)
})
site.now.forEach((item) => checkLink(`site.ts, now, ${item.label}`, item.to))
checkLink('site.ts, status', site.status.to)
for (const [from, to] of Object.entries(movedPages)) {
  checkLink(`nav.ts, movedPages, ${from}`, to)
  if (pages.has(from) || slugs.has(from.slice('/apps/'.length))) errors.push(`nav.ts, movedPages: "${from}" is a page of the site, so it cannot lead somewhere else.`)
}

// The press kit. Its zips are made by the build (scripts/press.ts); here its texts are held against apps.ts.

const WORDS = { short: [40, 60], long: [105, 135] } as const
for (const slug of Object.keys(press)) if (!slugs.has(slug)) errors.push(`press.ts: "${slug}" is not the slug of an app.`)
for (const app of apps) {
  const who = `press.ts, ${app.slug}`
  const kit = press[app.slug]
  if (!kit) {
    errors.push(`${who}: is missing. Every app has a press kit: write its short and its long text.`)
    continue
  }
  const page = JSON.stringify(app)
  for (const field of ['short', 'long'] as const) {
    const [min, max] = WORDS[field]
    const words = wordCount(kit[field])
    if (words < min || words > max) errors.push(`${who}: the ${field} text has ${words} words, write ${min} to ${max}.`)
    // A version, a date or a count that apps.ts does not have (any more) is a claim nobody can check.
    for (const figure of kit[field].match(/\d+(?:[.,]\d+)*/g) ?? []) {
      if (!page.includes(figure)) errors.push(`${who}: the ${field} text says "${figure}", which is nowhere in the app's entry in apps.ts.`)
    }
  }
  for (const file of kit.shots ?? []) if (!app.screenshots.some((shot) => shot.file === file)) errors.push(`${who}: "${file}" is not one of the app's screenshots in apps.ts.`)
  for (const file of Object.keys(kit.captions ?? {})) if (!kitShots(app).some((shot) => shot.file === file)) errors.push(`${who}: has a caption for "${file}", which is not one of the screenshots the kit offers.`)
  for (const shot of kitShots(app)) if (!shot.caption && !kit.captions?.[shot.file]) errors.push(`${who}: "${shot.file}" has no caption. Write one in \`captions\`.`)
  for (const shot of kitShots(app)) {
    const large = pub(largeShot(shot.file))
    if (!existsSync(large)) continue
    const [small, big] = [imageSize(pub(shot.file)), imageSize(large)]
    if (small && big && (big.width <= small.width || Math.abs(big.width / big.height - small.width / small.height) > 0.01)) errors.push(`${who}: "${largeShot(shot.file)}" is ${big.width} x ${big.height}. It must be the same picture as the ${small.width} x ${small.height} one, only larger.`)
  }
  if (kit.filmNote !== undefined && !app.film) errors.push(`${who}: has a filmNote, but the app has no film.`)
  if (kitShots(app).length > MAX_KIT_SHOTS) errors.push(`${who}: offers ${kitShots(app).length} screenshots, choose up to ${MAX_KIT_SHOTS}.`)
  for (const icon of kit.icons ?? []) {
    if (!checkFile(who, 'icon', icon)) continue
    const size = imageSize(pub(icon))
    if (!icon.endsWith('.png') || !size) errors.push(`${who}: icon "${icon}" must be a PNG.`)
    else if (size.width !== size.height) errors.push(`${who}: icon "${icon}" is ${size.width} x ${size.height}, not square.`)
  }
}
markFiles.forEach((mark) => checkFile('press.ts, markFiles', mark.name, mark.file))
if (!existsSync(pub(ogPressPath))) errors.push('press.ts: the share card of the press kit is missing. Draw it: npm run og -- press')

// The places on the globe. The list in travel.ts and the baked files in public/globe/ must be the same age:
// the globe is drawn from the files, the list on the page from travel.ts.

const BAKE = 'Run `npm run globe` and commit public/globe/ and src/components/globe/points.ts.'
{
  const isos = new Set<string>()
  const ids = new Set<string>()
  for (const place of places) {
    const who = `travel.ts, ${place.name || place.iso}`
    if (!/^[A-Z]{2}$/.test(place.iso)) errors.push(`${who}: iso "${place.iso}" is not two capital letters.`)
    if (isos.has(place.iso)) errors.push(`${who}: iso "${place.iso}" is used twice.`)
    isos.add(place.iso)
    if (!/^\d{3}$/.test(place.id)) errors.push(`${who}: id "${place.id}" is not a three digit Natural Earth id (keep leading zeros: '056').`)
    if (ids.has(place.id)) errors.push(`${who}: id "${place.id}" is used twice.`)
    ids.add(place.id)
    if (!place.name.trim()) errors.push(`${who}: the name is empty.`)
    if (place.kind === 'region' && !place.of) errors.push(`${who}: a region needs \`of\`, the country it belongs to.`)
    if (place.kind !== 'region' && place.of) errors.push(`${who}: \`of\` is only for a region (kind: 'region').`)
  }
  const homes = places.filter((place) => place.status === 'home').length
  if (homes !== 1) errors.push(`travel.ts: exactly one place is home, found ${homes}.`)

  const hash = travelHash()
  const atlasPath = pub('globe/atlas.bin')
  if (!existsSync(atlasPath)) errors.push(`travel.ts: public/globe/atlas.bin does not exist. ${BAKE}`)
  else {
    let header: AtlasHeader | null = null
    try {
      const file = gunzipSync(readFileSync(atlasPath))
      if (file.toString('latin1', 0, 4) !== MAGIC || file.readUInt32LE(4) !== VERSION) throw new Error('not this version')
      header = JSON.parse(file.toString('utf8', 12, 12 + file.readUInt32LE(8))) as AtlasHeader
    } catch {
      errors.push(`travel.ts: public/globe/atlas.bin cannot be read as a baked globe of version ${VERSION}. ${BAKE}`)
    }
    if (header) {
      if (header.hash !== hash) errors.push(`travel.ts: public/globe/atlas.bin was baked from another list of places (it says ${header.hash}, travel.ts is ${hash}). ${BAKE}`)
      for (const place of places) {
        const baked = header.places.find((entry) => entry.iso === place.iso)
        const drawn = baked && (baked.draw === 'symbol' || (baked.draw === 'shape' && (baked.indices?.[1] ?? 0) > 0))
        if (!drawn) errors.push(`travel.ts, ${place.name}: has no shape and no symbol in public/globe/atlas.bin, so the globe cannot show it. ${BAKE}`)
      }
    }
  }
  if (BAKED_HASH !== hash) errors.push(`travel.ts: src/components/globe/points.ts was baked from another list of places (it says ${BAKED_HASH}, travel.ts is ${hash}). ${BAKE}`)
  for (const place of places) {
    if (!LABEL_POINTS[place.iso]) errors.push(`travel.ts, ${place.name}: has no label point in src/components/globe/points.ts, so the list cannot show its distance. ${BAKE}`)
  }
  if (!existsSync(pub('globe/still.svg'))) errors.push(`travel.ts: public/globe/still.svg does not exist. ${BAKE}`)
  else {
    // The picture carries the list's fingerprint on its first element: the globe must not open on an older list than it turns into.
    const drawnFrom = /<svg[^>]*\sdata-hash="([0-9a-f]+)"/.exec(readFileSync(pub('globe/still.svg'), 'utf8').slice(0, 400))?.[1]
    if (drawnFrom !== hash) errors.push(`travel.ts: public/globe/still.svg was drawn from another list of places (it says ${drawnFrom ?? 'nothing'}, travel.ts is ${hash}). ${BAKE}`)
  }
}

// Report

for (const warning of warnings) console.warn(`warning  ${warning}`)

if (errors.length) {
  for (const error of errors) console.error(`error    ${error}`)
  console.error(`\nContent check failed: ${errors.length} ${errors.length === 1 ? 'problem' : 'problems'}.`)
  process.exit(1)
}

const shots = apps.reduce((n, app) => n + app.screenshots.length, 0)
console.log(`Content check passed: ${apps.length} apps, ${shots} screenshots, ${places.length} places on the globe${warnings.length ? `, ${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'}` : ''}.`)
