// Draws the smaller WebP copies of the screenshots that stand on an app's colour (AppStage: the home
// page, the Apps page, History, Competitions), so a picture 180 px wide does not load a file 1206 px wide.
//
//   npm run shots
//
// Needs cwebp once: brew install webp. The copies (public/images/apps/<slug>/copies/) are committed, with
// a fingerprint of each original in scripts/shots.json. `npm run check` fails when a copy is missing or
// its original has changed, so run this after adding or replacing a screenshot.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { copiesOf, stagedShots } from '../src/components/apps/stage.ts'
import { apps, SHOT_DEFAULT_SIZE } from '../src/content/apps.ts'

const ROOT = join(import.meta.dirname, '..')
const pub = (path: string) => join(ROOT, 'public', path)
const kB = (path: string) => `${Math.round(statSync(pub(path)).size / 1000)} kB`

try {
  execFileSync('cwebp', ['-version'], { stdio: 'ignore' })
} catch {
  console.error('cwebp is not installed. Run: brew install webp')
  process.exit(1)
}

const fingerprints: Record<string, string> = {}

for (const app of apps) {
  // Everything in this folder is made here, so copies of a screenshot that is gone go too.
  const folder = pub(`images/apps/${app.slug}/copies`)
  rmSync(folder, { recursive: true, force: true })

  for (const shot of stagedShots(app)) {
    mkdirSync(folder, { recursive: true })
    const width = shot.width ?? SHOT_DEFAULT_SIZE[shot.frame]!.width
    const copies = copiesOf(app, shot, width)
    for (const copy of copies) {
      execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-sharp_yuv', '-resize', String(copy.width), '0', pub(shot.file), '-o', pub(copy.file)])
    }
    fingerprints[shot.file] = createHash('sha256').update(readFileSync(pub(shot.file))).digest('hex').slice(0, 16)
    console.log(`${shot.file}  ${kB(shot.file)}  ->  ${copies.map((copy) => `${copy.width} px ${kB(copy.file)}`).join(', ')}`)
  }
}

writeFileSync(join(ROOT, 'scripts/shots.json'), `${JSON.stringify(fingerprints, null, 2)}\n`)
