// Draws the share cards (Open Graph images, 1200 x 630) that LinkedIn, Slack, iMessage and others
// show for a link: one for the site and one per app, from the content files.
//
//   npm run og               every card
//   npm run og -- sponsuno   only the cards for these slugs (plus the site card)
//
// Needs a Playwright Chromium once: npx playwright install chromium.
// The cards are committed. The build only points the meta tags at them (scripts/seo.ts),
// and `npm run check` fails when an app has no card, so run this after adding an app or a screenshot.

import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { apps, SHELVES, SHOT_DEFAULT_SIZE, type App, type AppShot } from '../src/content/apps.ts'
import { site } from '../src/content/site.ts'

import { OG_SIZE, ogAppPath, ogSitePath } from '../src/content/og.ts'

const ROOT = join(import.meta.dirname, '..')
const pub = (path: string) => join(ROOT, 'public', path)

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', woff2: 'font/woff2' }
const dataUrl = (path: string) => `data:${MIME[path.split('.').pop()!.toLowerCase()]};base64,${readFileSync(pub(path)).toString('base64')}`
const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// The mark, exactly as the browser tab shows it.
const MARK = readFileSync(pub('favicon.svg'), 'utf8').replace('<svg ', '<svg class="mark" ')

const BASE_CSS = `
  @font-face { font-family: 'Departure Mono'; src: url(${dataUrl('fonts/DepartureMono-Regular.woff2')}) format('woff2'); }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${OG_SIZE.width}px; height: ${OG_SIZE.height}px; overflow: hidden; }
  body { position: relative; background: #0a0a0a; color: #f2f0eb; font-family: 'Departure Mono', ui-monospace, monospace; }
  .top { position: absolute; left: 56px; right: 56px; top: 44px; display: flex; justify-content: space-between;
         font-size: 17px; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(242,240,235,0.55); }
  .top b { font-weight: 400; color: #f2f0eb; }
  .mark { display: inline-block; width: 34px; height: 34px; margin: -10px 10px -10px -3px; vertical-align: middle; transform: translateY(-2px); }
  .rule { position: absolute; left: 0; right: 0; height: 1px; background: rgba(242,240,235,0.28); }
  .serif { font-family: 'Instrument Serif', 'Times New Roman', serif; font-weight: 400; }
  .grain { position: absolute; inset: 0; opacity: 0.07; pointer-events: none; mix-blend-mode: screen;
           background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
`

const page = (css: string, body: string) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif&display=block">
<style>${BASE_CSS}${css}</style></head><body>${body}<div class="grain"></div></body></html>`

function siteCard(): string {
  return page(
    `
    .portrait { position: absolute; right: 0; top: 0; width: 470px; height: 630px; object-fit: cover; object-position: center top;
                filter: grayscale(1) contrast(1.05); opacity: 0.9;
                -webkit-mask-image: linear-gradient(to right, transparent 0, #000 45%); mask-image: linear-gradient(to right, transparent 0, #000 45%); }
    .name { position: absolute; left: 44px; bottom: -78px; font-size: 400px; line-height: 1; letter-spacing: -0.04em; }
    .facts { position: absolute; left: 60px; top: 150px; font-size: 21px; line-height: 1.75; letter-spacing: 0.08em; text-transform: uppercase; }
    .facts span { color: #ff4a17; }
    .url { position: absolute; right: 56px; bottom: 44px; font-size: 19px; letter-spacing: 0.06em; color: #f2f0eb; }
    `,
    `<img class="portrait" src="${dataUrl(site.portrait.src)}" alt="">
     <div class="top"><div>${MARK}<b>Alex</b>&nbsp;&nbsp;&nbsp;Portfolio 2026</div><div>${esc(site.location)}</div></div>
     <div class="rule" style="top:96px"></div>
     <div class="facts">${esc(site.role)}<br>${esc(site.employer)}<br><span>Now building ${esc(site.status.value)}</span></div>
     <div class="name serif">Alex</div>
     <div class="url">alexplatret.com</div>`,
  )
}

const shotSize = (shot: AppShot) =>
  shot.width && shot.height ? { width: shot.width, height: shot.height } : (SHOT_DEFAULT_SIZE[shot.frame] ?? { width: 1440, height: 900 })

/** The right half of an app card: up to two phones, or one framed wide screenshot that runs off the edge. */
function showcase(app: App): string {
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone').slice(0, 2)
  const wide = app.screenshots.find((shot) => shot.frame !== 'phone')
  if (app.screenshots[0]?.frame === 'phone' || (!wide && phones.length)) {
    return phones
      .map((shot, i) => {
        const h = 560
        const w = Math.round((h * shotSize(shot).width) / shotSize(shot).height)
        const right = 56 + i * (w + 28)
        return `<div class="phone" style="width:${w}px;height:${h}px;right:${right}px;top:${i ? 128 : 96}px"><img src="${dataUrl(shot.file)}" alt=""></div>`
      })
      .reverse()
      .join('')
  }
  if (!wide) return ''
  const w = 700
  const size = shotSize(wide)
  const h = Math.round((w * size.height) / size.width)
  const chrome = wide.frame === 'none' ? '' : `<div class="bar"><i></i><i></i><i></i></div>`
  return `<div class="wide ${wide.frame}" style="width:${w}px;top:150px"><div>${chrome}<img src="${dataUrl(wide.file)}" style="height:${h}px" alt=""></div></div>`
}

function appCard(app: App): string {
  const shelf = SHELVES.find((s) => (s.kinds as readonly string[]).includes(app.kind)) ?? SHELVES[0]
  const hasShots = app.screenshots.length > 0
  const icon = app.icon
    ? `<img class="icon" src="${dataUrl(app.icon)}" alt="">`
    : `<div class="icon plate serif">${esc(app.monogram ?? app.name.charAt(0).toUpperCase())}</div>`
  const nameSize = app.name.length > 16 ? 64 : app.name.length > 10 ? 80 : 96
  return page(
    `
    .left { position: absolute; left: 56px; top: 140px; width: ${hasShots ? 440 : 900}px; }
    .icon { width: 88px; height: 88px; border-radius: 20px; object-fit: cover; display: block; }
    .plate { background: #141614; border: 1px solid rgba(242,240,235,0.2); display: grid; place-items: center; font-size: 64px; color: #ff4a17; }
    h1 { font-size: ${nameSize}px; line-height: 0.95; letter-spacing: -0.02em; margin-top: 30px; }
    p { font-size: 21px; line-height: 1.5; color: rgba(242,240,235,0.72); margin-top: 22px; }
    .url { position: absolute; left: 56px; bottom: 44px; font-size: ${app.slug.length > 16 ? 15 : 18}px; letter-spacing: 0.04em; color: #ff4a17; }
    .phone { position: absolute; border-radius: 34px; overflow: hidden; border: 6px solid #1d1f1d; background: #000;
             box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
    .phone img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .wide { position: absolute; left: 556px; }
    .wide > div { border-radius: 12px; overflow: hidden; border: 1px solid rgba(242,240,235,0.16); background: #141614; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
    .wide.none > div { border: 0; background: transparent; box-shadow: none; }
    .bar { height: 30px; display: flex; align-items: center; gap: 7px; padding-left: 14px; border-bottom: 1px solid rgba(242,240,235,0.1); }
    .bar i { width: 10px; height: 10px; border-radius: 50%; background: rgba(242,240,235,0.25); }
    .wide img { width: 100%; object-fit: cover; object-position: top left; display: block; }
    `,
    `<div class="top"><div>${MARK}<b>Alex</b>&nbsp;&nbsp;/&nbsp;&nbsp;Apps&nbsp;&nbsp;/&nbsp;&nbsp;${esc(shelf.label)}</div><div>${esc(app.year)}</div></div>
     <div class="rule" style="top:96px"></div>
     ${showcase(app)}
     <div class="left">${icon}<h1 class="serif">${esc(app.name)}</h1><p>${esc(app.tagline)}</p></div>
     <div class="url">alexplatret.com/apps/${esc(app.slug)}</div>`,
  )
}

async function main() {
  const only = process.argv.slice(2)
  const targets = only.length ? apps.filter((app) => only.includes(app.slug)) : apps
  const unknown = only.filter((slug) => !apps.some((app) => app.slug === slug))
  if (unknown.length) throw new Error(`No app with slug ${unknown.join(', ')} in apps.ts`)

  mkdirSync(pub('og/apps'), { recursive: true })
  const browser = await chromium.launch()
  const tab = await browser.newPage({ viewport: OG_SIZE, deviceScaleFactor: 1 })
  const draw = async (html: string, out: string) => {
    await tab.setContent(html, { waitUntil: 'networkidle' })
    // A string, so the Node type check needs no DOM types: wait for both fonts before the shot.
    await tab.evaluate('document.fonts.ready.then(() => true)')
    await tab.screenshot({ path: pub(out), type: 'jpeg', quality: 86 })
    console.log(`  ${out}`)
  }

  await draw(siteCard(), ogSitePath)
  for (const app of targets) await draw(appCard(app), ogAppPath(app.slug))
  await browser.close()
  console.log(`Drew ${targets.length + 1} share cards.`)
}

if (import.meta.main) await main()
