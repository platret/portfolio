// Draws the name as it stands on the phone home page: the mark in chrome as the A, the letters in ink
// and no ground, so the page's own orange shows through. The same drawing as the site's share card.
//
//   node scripts/name.ts
//
// Needs a Playwright Chromium once: npx playwright install chromium. The picture is committed.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { site } from '../src/content/site.ts'

const ROOT = join(import.meta.dirname, '..')
const OUT = 'public/images/name.webp'
const path = /<path[^>]* d="([^"]+)"/.exec(readFileSync(join(ROOT, 'public/favicon.svg'), 'utf8'))![1]
const options = { path, ground: '#ff4a17', ink: '#0b0b0b', name: site.name.slice(1).toUpperCase(), width: 1200, height: 700, clear: true }

const browser = await chromium.launch()
const tab = await browser.newPage()
await tab.setContent(
  `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@700&display=block">
   <canvas id="card"></canvas><script>${readFileSync(join(import.meta.dirname, 'og-blade.js'), 'utf8')}</script>`,
  { waitUntil: 'networkidle' },
)
// Strings, so the Node type check needs no DOM types. Everything above the letters is cut off.
const url = await tab.evaluate(`drawSiteCard(${JSON.stringify(options)}).then(() => {
  const card = document.querySelector('#card')
  const { data, width, height } = card.getContext('2d').getImageData(0, 0, card.width, card.height)
  let top = 0
  while (top < height && !data.subarray(top * width * 4, (top + 1) * width * 4).some((v, i) => i % 4 === 3 && v > 2)) top++
  const cut = Object.assign(document.createElement('canvas'), { width, height: height - top })
  cut.getContext('2d').drawImage(card, 0, -top)
  return cut.toDataURL('image/webp', 0.9) + '|' + width + 'x' + (height - top)
})`)
const [data, size] = String(url).split('|')
const file = Buffer.from(data.split(',')[1], 'base64')
writeFileSync(join(ROOT, OUT), file)
await browser.close()
console.log(`  ${OUT} ${size}, ${Math.round(file.length / 1024)} kB`)
