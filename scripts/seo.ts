// Vite plugin: everything a crawler reads without running JavaScript.
//
// - robots.txt and sitemap.xml, from the content files, so a new app page is listed the moment
//   it is added to apps.ts.
// - One HTML file per page (apps/sponsuno.html, history.html, ...): a copy of index.html with that
//   page's title, description, canonical and share card. LinkedIn, Slack and iMessage read these
//   tags from the HTML and never run the app, so setting them in the browser alone is not enough.
//   Cloudflare serves /apps/sponsuno from apps/sponsuno.html (no redirect), GitHub Pages too.
//   Each file also carries the text of its page (scripts/text.ts).
// - 404.html, which both hosts send with status 404 for an address that is no page.
// - JSON-LD for the home page: who Alex is and where else to find him (GitHub, LinkedIn).
//
// Both hosts get the same files. URLs always point at the canonical domain, the one in index.html.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { apps } from '../src/content/apps.ts'
import { home, nav, pageTitle, SITE_ORIGIN } from '../src/content/nav.ts'
import { OG_SIZE, ogAppPath, ogSitePath, ogUrl } from '../src/content/og.ts'
import { GITHUB_URL, LINKEDIN_URL, X_URL, site } from '../src/content/site.ts'
import { escape, pageText } from './text.ts'

export function sitemapPaths(): string[] {
  const paths = ['/', ...nav.map((item) => item.to), ...apps.map((app) => `/apps/${app.slug}`)]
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

/** schema.org Person and WebSite for the home page. */
function jsonLd() {
  const person = {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}/#person`,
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
  const website = { '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, url: `${SITE_ORIGIN}/`, name: home.title, author: { '@id': person['@id'] } }
  // '<' escaped so no string in the content can close the script tag.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [person, website] }).replace(/</g, '\\u003c')
  return `<script type="application/ld+json">${json}</script>`
}

export function seo(): Plugin {
  let outDir = 'dist'
  let base = ''
  return {
    name: 'portfolio-seo',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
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
          html = html.replace('</head>', `    ${jsonLd()}\n  </head>`)
          writeFileSync(indexFile, html)
          continue
        }
        const file = join(outDir, `${head.path.slice(1)}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, html.replace(INTRO, ''))
      }
    },
  }
}
