// Draws the smaller WebP copies of every screenshot, for the strips on the app pages and for the screens that
// stand on an app's colour (AppStage), so a picture 180 px wide does not load a file 1206 px wide. The app icons,
// the film posters and the pictures of Alex get theirs too (src/content/pictures.ts).
//
//   npm run shots
//
// Needs cwebp once: brew install webp. The copies (public/images/apps/<slug>/copies/, public/images/rochade/copies/ and public/images/copies/) are committed, with
// a fingerprint of each original in scripts/shots.json. `npm run check` fails when a copy is missing or
// its original has changed, so run this after adding or replacing a screenshot, an icon or a poster.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { copiesOf } from '../src/components/apps/stage.ts'
import { apps, SHOT_DEFAULT_SIZE, type AppShot } from '../src/content/apps.ts'
import { hackathon } from '../src/content/hackathon.ts'
import { appCopies, ownCopies, type SmallCopy } from '../src/content/pictures.ts'

const ROOT = join(import.meta.dirname, '..')
const pub = (path: string) => join(ROOT, 'public', path)
const fingerprint = (path: string) => createHash('sha256').update(readFileSync(pub(path))).digest('hex').slice(0, 16)
const kB = (path: string) => `${Math.round(statSync(pub(path)).size / 1000)} kB`

try {
  execFileSync('cwebp', ['-version'], { stdio: 'ignore' })
} catch {
  console.error('cwebp is not installed. Run: brew install webp')
  process.exit(1)
}

const fingerprints: Record<string, string> = {}

/** Copies of anything that is not a screenshot. Width 0 keeps the size: an icon only changes its format. */
function draw(copies: SmallCopy[]) {
  for (const copy of copies) {
    const size = copy.width ? ['-resize', String(copy.width), '0'] : []
    execFileSync('cwebp', ['-quiet', '-q', copy.width ? '82' : '90', '-m', '6', '-sharp_yuv', ...size, pub(copy.from), '-o', pub(copy.file)])
    fingerprints[copy.from] = fingerprint(copy.from)
    console.log(`${copy.from}  ${kB(copy.from)}  ->  ${kB(copy.file)}`)
  }
}

/** Everything in such a folder is made here, so copies of a picture that is gone go too. */
function empty(path: string) {
  rmSync(pub(path), { recursive: true, force: true })
  mkdirSync(pub(path), { recursive: true })
}

function drawShots(shots: AppShot[]) {
  for (const shot of shots) {
    const width = shot.width ?? SHOT_DEFAULT_SIZE[shot.frame]!.width
    const copies = copiesOf(shot, width)
    for (const copy of copies) {
      execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-sharp_yuv', '-resize', String(copy.width), '0', pub(shot.file), '-o', pub(copy.file)])
    }
    fingerprints[shot.file] = fingerprint(shot.file)
    console.log(`${shot.file}  ${kB(shot.file)}  ->  ${copies.map((copy) => `${copy.width} px ${kB(copy.file)}`).join(', ')}`)
  }
}

for (const app of apps) {
  empty(`images/apps/${app.slug}/copies`)
  draw(appCopies(app))
  drawShots(app.screenshots)
}

empty('images/rochade/copies')
drawShots(Object.values(hackathon.stages).flatMap((stage) => stage.screenshots))

empty('images/copies')
draw(ownCopies)

writeFileSync(join(ROOT, 'scripts/shots.json'), `${JSON.stringify(fingerprints, null, 2)}\n`)
