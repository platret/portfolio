// Vite plugin: tells the browser in each page's HTML which files that page will need, so it fetches them with the
// first ones. Without it a phone downloads the app, runs it, learns which page this is, downloads that page's code,
// draws it, and only then finds the picture at its top: three waits in a row on a slow line.
//
// - The code and styles of the page itself, for the desktop and for the phone layout, each behind the media query the
//   router picks by, so nobody fetches the other one's.
// - The picture at the top, where there is one. `srcset` and `sizes` come from the same functions as the <img>'s
//   (stage.ts, pictures.ts): if the two ever differ, the browser fetches two files and says so in the console.
//
// It runs after scripts/seo.ts, which writes the files.

import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin, Rolldown } from 'vite'
import { copiesOf, copySet, stageShots, stripSizes } from '../src/components/apps/stage.ts'
import { apps, SHOT_DEFAULT_SIZE, SHOWCASE, type App, type AppShot } from '../src/content/apps.ts'
import { ownSet, posterCopy, SIZES, smaller } from '../src/content/pictures.ts'
import { site } from '../src/content/site.ts'

type Url = (path: string) => string
type Picture = { href: string } | { srcset: string; sizes: string }
/** `below` is a second picture that shows at the lower edge of the first screen: fetched early too, but after the first. */
type Layout = { module: string; picture?: (url: Url) => Picture | undefined; below?: (url: Url) => Picture | undefined }
type Page = { html: string; desktop: Layout; phone: Layout }

/** The same line as PHONE in src/hooks/useIsTouch.ts. */
const MEDIA = { desktop: '(min-width: 768px)', phone: '(max-width: 767px)' }

const sizeOf = (shot: AppShot) => (shot.width && shot.height ? { width: shot.width, height: shot.height } : SHOT_DEFAULT_SIZE[shot.frame]!)
const isPhone = (shot: AppShot) => shot.frame === 'phone'

/** A screenshot in a strip. One that is a loop has a poster of its own instead, so it is left to the page. */
const strip = (app: App, shot: AppShot | undefined, sizes: string, url: Url): Picture | undefined =>
  shot && !shot.video ? { srcset: copySet(copiesOf(app, shot, sizeOf(shot).width), url), sizes } : undefined

/** src/pages/AppDetail.tsx: the film's poster, else the first screenshot of the first strip. */
function appDesktop(app: App, url: Url): Picture | undefined {
  if (app.tryLines) return undefined // Its line to try comes first and is text.
  if (app.film) return { href: url(posterCopy(app.film.poster, 'desktop')) }
  const first = app.screenshots[0]
  if (!first) return undefined
  const shots = app.screenshots.filter((shot) => isPhone(shot) === isPhone(first))
  return strip(app, first, stripSizes(shots.map(sizeOf), 0, !isPhone(first)), url)
}

/** src/phone/Shots.tsx: phones first, then the wide ones. */
function appPhone(app: App, url: Url): Picture | undefined {
  const first = app.screenshots.find(isPhone) ?? app.screenshots[0]
  return first && strip(app, first, isPhone(first) ? SIZES.phoneShot : SIZES.wideShot, url)
}

/** src/phone/AppBody.tsx: the film stands under the tagline and the buttons. Tabbit has its line to try in between. */
function appBelow(app: App, url: Url): Picture | undefined {
  return app.film && !app.tryLines ? { href: url(posterCopy(app.film.poster, 'phone')) } : undefined
}

/** src/phone/AppEntry.tsx: the picture of the first app in the list. */
function listPhone(url: Url): Picture | undefined {
  const app = apps.find((item) => item.slug === SHOWCASE[0])
  const cover = app && stageShots(app, true).cover
  if (!app || !cover) return undefined
  const { width } = sizeOf(cover)
  const copies = copiesOf(app, cover, width)
  const original = copies.some((copy) => copy.width === width) ? [] : [{ file: cover.file, width }]
  return { srcset: copySet([...copies, ...original], url), sizes: SIZES.wideShot }
}

/** The pages that get a head start. One that is not named here still works, only without it. */
const PAGE_FILES: Record<string, string> = { '/': 'Home', '/apps': 'Apps', '/history': 'History', '/competitions': 'Competitions', '/about': 'About', '/press': 'Press' }

const PICTURES: Record<string, { desktop?: Layout['picture']; phone?: Layout['picture'] }> = {
  '/': { phone: (url) => ({ srcset: ownSet('images/name.webp', url), sizes: SIZES.name }) },
  '/apps': { phone: listPhone },
  '/about': {
    desktop: (url) => ({ href: url(smaller(site.portrait.src, 480)) }),
    phone: (url) => ({ srcset: ownSet('images/alex.webp', url), sizes: SIZES.portrait }),
  },
}

function pages(): Page[] {
  const own = Object.entries(PAGE_FILES).map(([path, file]) => ({
    html: path === '/' ? 'index.html' : `${path.slice(1)}.html`,
    desktop: { module: `/src/pages/${file}.tsx`, picture: PICTURES[path]?.desktop },
    phone: { module: `/src/phone/${file}.tsx`, picture: PICTURES[path]?.phone },
  }))
  const details = apps.map((app) => ({
    html: `apps/${app.slug}.html`,
    desktop: { module: '/src/pages/AppDetail.tsx', picture: (url: Url) => appDesktop(app, url) },
    phone: { module: '/src/phone/AppPage.tsx', picture: (url: Url) => appPhone(app, url), below: (url: Url) => appBelow(app, url) },
  }))
  return [...own, ...details]
}

const attr = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

export function preload(): Plugin {
  let outDir = 'dist'
  let base = '/'
  return {
    name: 'portfolio-preload',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      base = config.base
    },
    writeBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((file): file is Rolldown.OutputChunk => file.type === 'chunk')
      const url: Url = (path) => base + path

      /** The files of a page that index.html does not name already: its chunk, what that imports, and their styles. */
      function filesOf(module: string, html: string) {
        const start = chunks.find((chunk) => chunk.facadeModuleId?.endsWith(module))
        if (!start) throw new Error(`preload: no chunk for ${module}.`)
        const scripts = new Set<string>()
        const styles = new Set<string>()
        const visit = (chunk: Rolldown.OutputChunk) => {
          if (scripts.has(chunk.fileName) || html.includes(url(chunk.fileName))) return
          scripts.add(chunk.fileName)
          const css = (chunk as { viteMetadata?: { importedCss: Set<string> } }).viteMetadata?.importedCss ?? []
          for (const file of css) if (!html.includes(url(file))) styles.add(file)
          for (const name of chunk.imports) {
            const next = chunks.find((item) => item.fileName === name)
            if (next) visit(next)
          }
        }
        visit(start)
        return { scripts, styles }
      }

      // The 404 page is set in the mono on the phone too.
      const missing = join(outDir, '404.html')
      writeFileSync(missing, readFileSync(missing, 'utf8').replace(/(<link rel="preload") media="[^"]*"( href="[^"]*DepartureMono)/, '$1$2'))

      for (const page of pages()) {
        const file = join(outDir, page.html)
        const html = readFileSync(file, 'utf8')
        const links = (['desktop', 'phone'] as const).flatMap((screen) => {
          const media = `media="${MEDIA[screen]}"`
          const layout = page[screen]
          const { scripts, styles } = filesOf(layout.module, html)
          const image = (picture: Picture | undefined, first: boolean) => {
            if (!picture) return []
            const start = `<link rel="preload" as="image"${first ? ' fetchpriority="high"' : ''} ${media}`
            return ['href' in picture ? `${start} href="${attr(picture.href)}">` : `${start} imagesrcset="${attr(picture.srcset)}" imagesizes="${attr(picture.sizes)}">`]
          }
          return [
            ...[...styles].map((name) => `<link rel="preload" as="style" crossorigin ${media} href="${url(name)}">`),
            ...[...scripts].map((name) => `<link rel="modulepreload" crossorigin ${media} href="${url(name)}">`),
            ...image(layout.picture?.(url), true),
            ...image(layout.below?.(url), false),
          ]
        })
        writeFileSync(file, html.replace('</head>', () => `  ${links.join('\n    ')}\n  </head>`))
      }
    },
  }
}
