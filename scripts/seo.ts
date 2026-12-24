// Vite plugin: everything a crawler reads without running JavaScript.
//
// - robots.txt and sitemap.xml, from the content files, so a new app page is listed the moment
//   it is added to apps.ts.
// - One HTML file per page (apps/sponsuno.html, history.html, ...): a copy of index.html with that
//   page's title, description, canonical and share card. LinkedIn, Slack and iMessage read these
//   tags from the HTML and never run the app, so setting them in the browser alone is not enough.
//   Cloudflare serves /apps/sponsuno from apps/sponsuno.html (no redirect), GitHub Pages too.
//   Each file also carries the text of its page (scripts/text.ts).
// - For an address that has moved (movedPages in nav.ts): a line in _redirects, which Cloudflare answers with a 301,
//   and a small HTML file that sends the browser on, for GitHub Pages and any other host that does not read _redirects.
// - 404.html, which both hosts send with status 404 for an address that is no page.
// - JSON-LD for the home page: who Alex is and where else to find him (GitHub, LinkedIn).
// - JSON-LD for every app page: what the app is, who made it, where to get it, and the way back to Apps.
//
// Both hosts get the same files. URLs always point at the canonical domain, the one in index.html.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { apps, KIND_LABEL, type App, type AppKind } from '../src/content/apps.ts'
import { home, movedPages, nav, pageTitle, pressPage, SITE_ORIGIN } from '../src/content/nav.ts'
import { OG_SIZE, ogAppPath, ogPressPath, ogSitePath, ogUrl } from '../src/content/og.ts'
import { GITHUB_URL, LINKEDIN_URL, X_URL, site } from '../src/content/site.ts'
import { escape, pageText } from './text.ts'

export function sitemapPaths(): string[] {
  const paths = ['/', ...nav.map((item) => item.to), ...apps.map((app) => `/apps/${app.slug}`), pressPage.to]
  return [...new Set(paths)]
}

type PageHead = { path: string; title: string; description: string; image: string; imageAlt: string }

/** The head of every page that has a URL of its own. Mirrors the route heads in src/router/routes.ts. */
export function pageHeads(): PageHead[] {
  const siteCard = { image: ogSitePath, imageAlt: `${site.name}: ${site.role}, ${site.location}` }
  return [
    { path: '/', title: home.title, description: home.description, ...siteCard },
    ...nav.map((item) => ({
      path: item.to,
      title: item.title,
      description: item.description.replace('{n}', String(apps.length)),
      ...siteCard,
    })),
    ...apps.map((app) => ({
      path: `/apps/${app.slug}`,
      title: pageTitle(app.name),
      description: app.tagline,
      image: ogAppPath(app.slug),
      imageAlt: `${app.name}: ${app.tagline}`,
    })),
    {
      path: pressPage.to,
      title: pressPage.title,
      description: pressPage.description.replace('{n}', String(apps.length)),
      image: ogPressPath,
      imageAlt: `${pressPage.label}: ${apps.length} apps by ${site.name}`,
    },
  ]
}

/** Sets <meta {attr}="{key}" content> in the head, adding it before </head> when it is missing. */
function setMeta(html: string, attr: 'name' | 'property', key: string, value: string) {
  const tag = `<meta ${attr}="${key}" content="${escape(value)}" />`
  const existing = new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, '\\$&')}" content="[^"]*"\\s*/?>`)
  return existing.test(html) ? html.replace(existing, tag) : html.replace('</head>', `    ${tag}\n  </head>`)
}

function withHead(html: string, head: PageHead) {
  const url = SITE_ORIGIN + head.path
  const image = ogUrl(SITE_ORIGIN, head.image)
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(head.title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`)
  const tags: [attr: 'name' | 'property', key: string, value: string][] = [
    ['name', 'description', head.description],
    ['property', 'og:title', head.title],
    ['property', 'og:description', head.description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:image:width', String(OG_SIZE.width)],
    ['property', 'og:image:height', String(OG_SIZE.height)],
    ['property', 'og:image:alt', head.imageAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:creator', '@alexplatret'],
    ['name', 'twitter:title', head.title],
    ['name', 'twitter:description', head.description],
    ['name', 'twitter:image', image],
  ]
  for (const [attr, key, value] of tags) out = setMeta(out, attr, key, value)
  return out
}

/** The intro in index.html. It only plays on the home page, so the other files go without it. */
const INTRO = /\s*<!-- intro -->[\s\S]*?<!-- \/intro -->/

const ROOT = '<div id="root"></div>'

/** The text goes in with a function: a '$' in the content must not be read as a pattern. */
const withText = (html: string, path: string | null, base: string) => html.replace(ROOT, () => `<div id="root">${pageText(path, base)}</div>`)

const PERSON = `${SITE_ORIGIN}/#person`

/** '<' is escaped so no string in the content can close the script tag. The tag goes in with a function: see withText. */
function withJsonLd(html: string, graph: object[]) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
  return html.replace('</head>', () => `    <script type="application/ld+json">${json}</script>\n  </head>`)
}

/** schema.org Person and WebSite for the home page. */
function homeGraph() {
  const person = {
    '@type': 'Person',
    '@id': PERSON,
    name: site.fullName,
    alternateName: site.name,
    url: `${SITE_ORIGIN}/`,
    image: `${SITE_ORIGIN}/${site.portrait.src}`,
    jobTitle: site.role,
    description: site.intro,
    address: { '@type': 'PostalAddress', addressLocality: 'Zurich', addressCountry: 'CH' },
    knowsAbout: site.facts.flatMap((fact) => fact.list),
    sameAs: [GITHUB_URL, LINKEDIN_URL, X_URL],
  }
  const website = { '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, url: `${SITE_ORIGIN}/`, name: home.title, author: { '@id': PERSON } }
  return [person, website]
}

/** The schema.org type of each kind, and Google's name for its category. A kind that says nothing about the
 *  category (an iPhone app can be anything) has none. */
const SCHEMA: Record<AppKind, { type: string | string[]; category?: string }> = {
  ios: { type: 'SoftwareApplication' },
  mac: { type: 'SoftwareApplication', category: 'UtilitiesApplication' },
  web: { type: 'WebApplication' },
  game: { type: ['VideoGame', 'WebApplication'], category: 'GameApplication' },
  desktop: { type: 'SoftwareApplication' },
  tool: { type: 'SoftwareApplication', category: 'DeveloperApplication' },
  extension: { type: 'SoftwareApplication', category: 'BrowserApplication' },
}

/** The operating systems among an app's platforms: 'iPhone' runs iOS, 'macOS 14+' is one, 'Web' and 'Chrome' are not. */
const systems = (app: App) =>
  app.platforms.flatMap((platform) => {
    if (/^(iPhone|iPad)\b/.test(platform)) return ['iOS']
    return /^(iOS|iPadOS|macOS|Windows|Linux|Android)\b/.test(platform) ? [platform] : []
  })

/** schema.org for one app page. Only what apps.ts says: a field the app does not have is left out (JSON drops undefined). */
function appGraph(app: App) {
  const url = `${SITE_ORIGIN}/apps/${app.slug}`
  const id = `${url}#app`
  const author = { '@type': 'Person', '@id': PERSON, name: site.fullName, url: `${SITE_ORIGIN}/` }
  const { type, category } = SCHEMA[app.kind]
  const elsewhere = [app.liveUrl, ...(app.listings ?? []).map((listing) => listing.url)].filter((item) => item !== undefined)
  const software = {
    '@type': type,
    '@id': id,
    name: app.name,
    description: app.tagline,
    url,
    image: ogUrl(SITE_ORIGIN, ogAppPath(app.slug)),
    applicationCategory: category,
    applicationSubCategory: KIND_LABEL[app.kind],
    operatingSystem: systems(app).join(', ') || undefined,
    creativeWorkStatus: app.status,
    // Said out loud in the status, or not said here.
    isAccessibleForFree: /\bfree and open source\b/i.test(app.status) || undefined,
    downloadUrl: app.installUrl,
    sameAs: elsewhere.length ? elsewhere : undefined,
    isBasedOn: app.basedOn?.url,
    author,
  }
  // codeRepository belongs to source code, not to an app, so the repository is a thing of its own, under its own name.
  const source = {
    '@type': 'SoftwareSourceCode',
    '@id': `${url}#source`,
    name: app.repoUrl?.replace('https://github.com/', ''),
    codeRepository: app.repoUrl,
    targetProduct: { '@id': id },
    author: { '@id': PERSON },
  }
  const crumbs = [
    { name: 'Apps', item: `${SITE_ORIGIN}/apps` },
    { name: app.name, item: url },
  ]
  const breadcrumb = { '@type': 'BreadcrumbList', itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, ...crumb })) }
  return [software, ...(app.repoUrl && !app.isPrivateRepo ? [source] : []), breadcrumb]
}

/** A page that only leads to another one. The browser replaces it at once, so Back does not stop on it. */
const movedPage = (to: string, base: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escape(pageTitle('This page has moved'))}</title>
    <link rel="canonical" href="${escape(SITE_ORIGIN + to.split('#')[0])}" />
    <meta http-equiv="refresh" content="0; url=${escape(base + to)}" />
  </head>
  <body>
    <p>This page has moved. <a href="${escape(base + to)}">Go to its new place</a></p>
  </body>
</html>
`

export function seo(): Plugin {
  let outDir = 'dist'
  let base = ''
  return {
    name: 'portfolio-seo',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      base = config.base.replace(/\/$/, '')
    },
    generateBundle() {
      const urls = sitemapPaths()
        .map((path) => `  <url><loc>${escape(SITE_ORIGIN + path)}</loc></url>`)
        .join('\n')

      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })

      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
      })

      // https://developers.cloudflare.com/workers/static-assets/redirects/
      this.emitFile({
        type: 'asset',
        fileName: '_redirects',
        source: Object.entries(movedPages)
          .map(([from, to]) => `${base + from} ${base + to} 301\n${base + from}/ ${base + to} 301\n`)
          .join(''),
      })
    },
    // index.html is final only once the bundle is written, with the hashed asset URLs in it.
    writeBundle() {
      const indexFile = join(outDir, 'index.html')
      const shell = readFileSync(indexFile, 'utf8')
      if (!shell.includes(ROOT)) throw new Error(`seo: index.html has no ${ROOT} to put the text in.`)
      const missing = withHead(shell, { path: '/', title: pageTitle('Page not found'), description: home.description, image: ogSitePath, imageAlt: site.name })
        .replace(/\s*<link rel="canonical"[^>]*>/, '')
        .replace(INTRO, '')
      writeFileSync(join(outDir, '404.html'), withText(setMeta(missing, 'name', 'robots', 'noindex'), null, base))
      for (const head of pageHeads()) {
        let html = withText(withHead(shell, head), head.path, base)
        if (head.path === '/') {
          writeFileSync(indexFile, withJsonLd(html, homeGraph()))
          continue
        }
        const app = apps.find((item) => head.path === `/apps/${item.slug}`)
        if (app) html = withJsonLd(html, appGraph(app))
        const file = join(outDir, `${head.path.slice(1)}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, html.replace(INTRO, ''))
      }
      for (const [from, to] of Object.entries(movedPages)) {
        const file = join(outDir, `${from.slice(1)}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, movedPage(to, base))
      }
    },
  }
}
