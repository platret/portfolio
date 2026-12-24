// The text of every page as plain HTML, from the same content files the pages are drawn from.
// scripts/seo.ts puts it into the built files, for whoever reads a page without running it: many AI
// tools and some search engines. Visitors with JavaScript never see it (index.html, '.plain').
//
// The email address is left out on purpose: in plain HTML it would be easy to harvest for spam.

import { apps, SHOWCASE, type App } from '../src/content/apps.ts'
import { competitions, hackathon, programme } from '../src/content/competitions.ts'
import { chapters, history, kindLine } from '../src/content/history.ts'
import { nav, pressPage } from '../src/content/nav.ts'
import { fileFacts, press, pressMaker, pressUse, priceOf, type PressFile } from '../src/content/press.ts'
import { RESULTS } from '../src/content/results.ts'
import { roles, site } from '../src/content/site.ts'
import { rowLabel, travelCounts, travelRows, travelText } from '../src/content/travel.ts'
import { LABEL_POINTS } from '../src/components/globe/points.ts'
import { pressFiles } from './press.ts'

export const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const h1 = (text: string) => `<h1>${escape(text)}</h1>`
const h2 = (text: string) => `<h2>${escape(text)}</h2>`
const h3 = (html: string) => `<h3>${html}</h3>`
const p = (text: string) => `<p>${escape(text)}</p>`
const list = (items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`
const link = (url: string, text: string) => `<a href="${escape(url)}">${escape(text)}</a>`

/** `base` is '' on alexplatret.com and '/portfolio' on GitHub Pages. */
type Page = (base: string) => string[]

const appList = (base: string) => list(apps.map((app) => `${link(`${base}/apps/${app.slug}`, app.name)}: ${escape(app.tagline)}`))

const homePage: Page = (base) => [
  h1(`${site.name}, ${site.role.toLowerCase()} in Zurich`),
  p(site.intro),
  h2('Apps'),
  appList(base),
  h2('Results'),
  list(RESULTS.map((result) => escape(`${result.value}${result.suffix}, ${result.caption}. ${result.detail}`))),
]

const appsPage: Page = (base) => [h1('Apps'), appList(base)]

const appPage = (app: App): Page => (base) => {
  const links = [
    app.liveUrl && link(app.liveUrl, `${app.name} website`),
    ...(app.pages ?? []).map((page) => `${escape(page.label)}: ${link(page.url, page.value)}`),
    app.installUrl && link(app.installUrl, app.installLabel ?? 'Install'),
    app.repoUrl && link(app.repoUrl, 'Source code'),
    ...(app.listings ?? []).map((listing) => link(listing.url, listing.label)),
    app.basedOn && `Based on ${link(app.basedOn.url, app.basedOn.label)}`,
    link(`${base}${pressPage.to}#${app.slug}`, pressPage.label),
  ].filter((item) => typeof item === 'string')
  return [
    h1(app.name),
    p(app.tagline),
    ...app.description.split('\n\n').map(p),
    h2('Highlights'),
    list(app.highlights.map(escape)),
    ...(app.story ? [h2('What I built'), p(app.story.built), p(app.story.choice)] : []),
    h2('Facts'),
    list([`Year: ${app.year}`, `Platforms: ${app.platforms.join(', ')}`, `Status: ${app.status}`, `Built with: ${app.stack.join(', ')}`].map(escape)),
    ...(links.length ? [h2('Links'), list(links)] : []),
  ]
}

const historyPage: Page = (base) => [
  h1('History'),
  ...[...new Set(history.map((item) => item.year))].flatMap((year) => [
    h2(year),
    p(chapters[year]),
    ...history
      .filter((item) => item.year === year)
      .flatMap((item) => [h3(item.to ? link(base + item.to, item.title) : escape(item.title)), p(`${kindLine(item)}. ${item.detail}`)]),
  ]),
]

const competitionsPage: Page = (base) => [
  h1('Competitions'),
  ...competitions.flatMap((item) => {
    if (item.id === 'zentralhack')
      return [
        h2(`${hackathon.event}: ${hackathon.name}`),
        p(`${hackathon.month}. ${hackathon.team}. ${hackathon.track}.`),
        p(hackathon.text),
        list(hackathon.beats.map((beat) => escape(`${beat.label}: ${beat.detail}`))),
        `<p>${[link(`${base}/apps/${hackathon.app}`, `More about ${hackathon.name}`), ...hackathon.links.map((l) => link(l.href, l.label))].join(' ')}</p>`,
      ]
    return [h2(item.name), p(`${item.figure}, ${item.note}`), ...(item.block ? [p(item.block.text)] : [])]
  }),
  h2(programme.title.join(' ')),
  p(programme.text),
]

const aboutPage: Page = (base) => [
  h1(`About ${site.name}`),
  p(site.about.text),
  p(site.intro),
  h2('What I do'),
  list(roles.map((job) => escape(`${job.years}: ${job.role}, ${job.where.replace(' · ', ', ')} (${job.tags.join(', ')})`))),
  h2('Right now'),
  list(site.now.map((item) => `${escape(item.label)}: ${item.to ? link(base + item.to, item.value) : escape(item.value)}`)),
  h2('What I use'),
  list(site.facts.map((fact) => escape(`${fact.label}: ${fact.list.join(', ')}`))),
  // The globe is a picture of this list. Same rows, same order, same words as the buttons on the page.
  h2(travelText.label),
  p(`${travelCounts().countries} ${travelText.heading.join(' ')} ${travelText.lead.join(' ')}`),
  list(travelRows(LABEL_POINTS).map((row) => escape(rowLabel(row)))),
]

const download = (base: string, file: PressFile) => `<a href="${escape(`${base}/${file.file}`)}" download="${escape(file.name)}">${escape(file.label)}</a> (${escape(fileFacts(file))})${file.note ? `. ${escape(file.note)}` : ''}`

/** The whole kit works as plain HTML too: every text to select, every file to download. Only the copy buttons are missing. */
const pressKitPage: Page = (base) => {
  const { kits, mark } = pressFiles()
  return [
    h1(pressPage.label),
    p(pressPage.description.replace('{n}', String(apps.length))),
    p(pressMaker.join(' ')),
    ...[...apps].sort((a, b) => SHOWCASE.indexOf(a.slug) - SHOWCASE.indexOf(b.slug)).flatMap((app) => {
      const kit = kits[app.slug]
      const price = priceOf(app)
      const facts = [
        `Status: ${escape(app.status)}`,
        `Platforms: ${escape(app.platforms.join(', '))}`,
        price && `Price: ${escape(price)}`,
        app.liveUrl && link(app.liveUrl, 'Website'),
        app.installUrl && link(app.installUrl, app.installLabel ?? 'Download'),
        app.repoUrl && link(app.repoUrl, 'Source code'),
        ...(app.listings ?? []).map((listing) => link(listing.url, listing.label)),
        app.basedOn && `Based on ${link(app.basedOn.url, app.basedOn.label)}`,
        link(`${base}/apps/${app.slug}`, `The ${app.name} page`),
      ].filter((item) => typeof item === 'string')
      return [
        `<h2 id="${app.slug}">${escape(app.name)}</h2>`,
        p(app.tagline),
        `<p>${download(base, { ...kit.zip, label: `Download everything about ${app.name}` })}</p>`,
        list(facts),
        h3('Short text'),
        p(press[app.slug].short),
        h3('Long text'),
        p(press[app.slug].long),
        h3('Files'),
        list([...kit.icons, kit.card, ...(kit.film ? [kit.film] : []), ...kit.shots].map((file) => download(base, file))),
      ]
    }),
    h2('The mark'),
    list(mark.map((file) => download(base, file))),
    h2('Using it'),
    p(`${pressUse.purpose} ${pressUse.care}`),
  ]
}

const missingPage: Page = (base) => [h1('Nothing here.'), `<p>There is no page at this address. ${link(`${base}/`, 'Go to the home page')}</p>`]

const pages: Record<string, Page> = {
  '/': homePage,
  '/apps': appsPage,
  '/history': historyPage,
  '/competitions': competitionsPage,
  '/about': aboutPage,
  [pressPage.to]: pressKitPage,
  ...Object.fromEntries(apps.map((app) => [`/apps/${app.slug}`, appPage(app)])),
}

/** The text of the page at `path`; null is the page for addresses that do not exist. */
export function pageText(path: string | null, base: string): string {
  const page = path === null ? missingPage : pages[path]
  if (!page) throw new Error(`text.ts has no text for ${path}. Add the page to \`pages\`.`)
  const menu = [link(`${base}/`, 'Home'), ...nav.map((item) => link(base + item.to, item.label))].join(' ')
  const elsewhere = [...site.links.map((item) => link(item.href, item.label)), link(base + pressPage.to, pressPage.label)].join(' ')
  return `<div class="plain"><nav>${menu}</nav><main>${page(base).join('')}</main><footer><p>${elsewhere}</p></footer></div>`
}
