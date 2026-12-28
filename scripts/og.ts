// Draws the share cards (Open Graph images, 1200 x 630) that LinkedIn, Slack, iMessage and others
// show for a link: one for the site and one per app, from the content files.
//
//   npm run og               every card
//   npm run og -- sponsuno   only the cards for these slugs (plus the site card)
//   npm run og -- press      only the card of the press kit
//
// Needs a Playwright Chromium once: npx playwright install chromium.
// The cards are committed. The build only points the meta tags at them (scripts/seo.ts),
// and `npm run check` fails when an app has no card, so run this after adding an app or a screenshot.

import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { stageShots } from '../src/components/apps/stage.ts'
import { apps, SHOT_DEFAULT_SIZE, SHOWCASE, type App, type AppShot } from '../src/content/apps.ts'
import { pressPage } from '../src/content/nav.ts'
import { site } from '../src/content/site.ts'

import { OG_SIZE, ogAppPath, ogPressPath, ogSitePath } from '../src/content/og.ts'

const ROOT = join(import.meta.dirname, '..')
const pub = (path: string) => join(ROOT, 'public', path)

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }
const dataUrl = (path: string) => `data:${MIME[path.split('.').pop()!.toLowerCase()]};base64,${readFileSync(pub(path)).toString('base64')}`
const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const GROUND = '#ff4a17'
const INK = '#0b0b0b'
const PAPER = '#f2f0eb'

// The name as one drawn word, from the phone's first screen, so the two can never differ.
const NAME_PATHS = [...readFileSync(join(ROOT, 'src/phone/NameLockup.tsx'), 'utf8').matchAll(/ d="([^"]+)"/g)].map((match) => match[1])

const page = (css: string, body: string) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700&display=block">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: ${OG_SIZE.width}px; height: ${OG_SIZE.height}px; overflow: hidden;
         font-family: 'Inter Tight', sans-serif; font-weight: 600; -webkit-font-smoothing: antialiased; }
  ${css}
</style></head><body>${body}</body></html>`

/** The name of the phone's first screen in paper on ink. The orange ends in the long leg of the A, carried on to the
 *  top edge and down to the corner, and the line above is as wide as the L, E and X under it. */
function siteCard(): string {
  return page(
    `
    body { background: ${INK}; }
    svg { display: block; }
    `,
    `<svg width="${OG_SIZE.width}" height="${OG_SIZE.height}" viewBox="0 0 1200 630">
       <path fill="${GROUND}" d="M0 0H363.758L0 630Z"/>
       <!-- A little orange under the leg, or a dark hairline shows between the two edges. -->
       <path fill="${GROUND}" d="M233.91 217.96h9L49 553.8h-9Z"/>
       <g fill="${PAPER}" fill-rule="evenodd" transform="translate(2.914 157.227) scale(1.78635)">${NAME_PATHS.map((d) => `<path d="${d}"/>`).join('')}</g>
       <text x="424.66" y="122.08" fill="${PAPER}" font-size="63.1" letter-spacing="-0.03em">${esc(site.role)}, ${esc(site.location.split(',')[0])}</text>
     </svg>`,
  )
}

const shotSize = (shot: AppShot) =>
  shot.width && shot.height ? { width: shot.width, height: shot.height } : (SHOT_DEFAULT_SIZE[shot.frame] ?? { width: 1440, height: 900 })

/** The right half of an app card: up to two phones, or one wide screenshot that runs off the corner. */
function showcase(app: App): string {
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone').slice(0, 2)
  const wide = stageShots(app, true).cover
  if (app.screenshots[0]?.frame === 'phone' || (!wide && phones.length)) {
    return phones
      .map((shot, i) => {
        const w = 268
        const h = Math.round((w * shotSize(shot).height) / shotSize(shot).width)
        return `<div class="phone" style="width:${w}px;height:${h}px;left:${600 + i * (w + 24)}px;top:${i ? 132 : 56}px"><img src="${dataUrl(shot.file)}" alt=""></div>`
      })
      .join('')
  }
  if (!wide) return ''
  const h = 500
  const w = Math.round((h * shotSize(wide).width) / shotSize(wide).height)
  return `<div class="wide" style="width:${w}px;height:${h}px"><img src="${dataUrl(wide.file)}" alt=""></div>`
}

function appCard(app: App): string {
  const icon = app.icon
    ? `<img class="icon" src="${dataUrl(app.icon)}" alt="">`
    : `<div class="icon plate">${esc(app.monogram ?? app.name.charAt(0).toUpperCase())}</div>`
  return page(
    `
    body { background: ${app.card.tint}; color: ${app.card.light ? '#fff' : INK}; }
    .icon { position: absolute; left: 52px; top: 56px; width: 112px; height: 112px; border-radius: 26px; object-fit: cover; }
    .plate { background: ${INK}; color: ${GROUND}; display: grid; place-items: center; font-size: 64px; }
    .text { position: absolute; left: 52px; bottom: 52px; width: ${app.screenshots.length ? 500 : 1096}px; }
    h1 { font-size: ${app.name.length > 16 ? 64 : app.name.length > 9 ? 86 : 108}px; font-weight: 700; line-height: 0.95; letter-spacing: -0.045em; margin-left: -0.05em; }
    p { font-size: 31px; line-height: 1.25; letter-spacing: -0.015em; margin-top: 20px; text-wrap: balance; }
    .phone, .wide { position: absolute; overflow: hidden; background: ${INK}; box-shadow: 0 30px 70px rgba(0, 0, 0, 0.32); }
    .phone { border: 7px solid ${INK}; border-radius: 42px; }
    .wide { left: 600px; top: 130px; border-radius: 20px 0 0 0; }
    .phone img, .wide img { width: 100%; height: 100%; object-fit: cover; object-position: top left; display: block; }
    `,
    `${showcase(app)}${icon}<div class="text"><h1>${esc(app.name)}</h1><p>${esc(app.tagline)}</p></div>`,
  )
}

/** The press kit: its name, and every app's icon in the row of the Apps page. */
function pressCard(): string {
  const icons = SHOWCASE.map((slug) => apps.find((app) => app.slug === slug)).filter((app) => app?.icon)
  return page(
    `
    body { background: ${GROUND}; color: ${INK}; }
    h1 { position: absolute; left: 42px; top: 38px; font-size: 226px; font-weight: 700; line-height: 0.9; letter-spacing: -0.045em; }
    p { position: absolute; left: 52px; top: 270px; font-size: 40px; line-height: 1.2; letter-spacing: -0.025em; }
    ul { position: absolute; left: 52px; right: 52px; bottom: 52px; display: flex; justify-content: space-between; padding: 26px 28px; border-radius: 48px; background: ${INK}; list-style: none; }
    li { width: 148px; height: 148px; border-radius: 33px; overflow: hidden; box-shadow: 0 0 0 1px rgb(242 240 235 / 0.14); }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .margin { scale: 1.26; }
    `,
    `<h1>${esc(pressPage.label)}</h1><p>Texts, icons and screenshots for ${apps.length} apps by ${esc(site.name)}</p>
     <ul>${icons.map((app) => `<li><img class="${app!.iconMargin ? 'margin' : ''}" src="${dataUrl(app!.icon!)}" alt=""></li>`).join('')}</ul>`,
  )
}

async function main() {
  const asked = process.argv.slice(2)
  const only = asked.filter((name) => name !== 'press')
  const onlyPress = asked.length > 0 && only.length === 0
  const targets = only.length ? apps.filter((app) => only.includes(app.slug)) : apps
  const unknown = only.filter((slug) => !apps.some((app) => app.slug === slug))
  if (unknown.length) throw new Error(`No app with slug ${unknown.join(', ')} in apps.ts`)

  mkdirSync(pub('og/apps'), { recursive: true })
  const browser = await chromium.launch()
  const tab = await browser.newPage({ viewport: OG_SIZE, deviceScaleFactor: 1 })
  const draw = async (html: string, out: string) => {
    await tab.setContent(html, { waitUntil: 'networkidle' })
    // Wait for the font before the shot.
    await tab.evaluate('document.fonts.ready.then(() => true)')
    await tab.screenshot({ path: pub(out), type: 'jpeg', quality: 92 })
    console.log(`  ${out}`)
  }

  let drawn = 0
  if (!onlyPress) {
    await draw(siteCard(), ogSitePath)
    for (const app of targets) await draw(appCard(app), ogAppPath(app.slug))
    drawn = targets.length + 1
  }
  if (asked.length === 0 || asked.includes('press')) {
    await draw(pressCard(), ogPressPath)
    drawn++
  }
  await browser.close()
  console.log(`Drew ${drawn} share ${drawn === 1 ? 'card' : 'cards'}.`)
}

if (import.meta.main) await main()
