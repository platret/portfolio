// Vite plugin: adds a rule to dist/_headers (from public/_headers) for every file in /assets, so browsers keep them for
// good. Their names change with their content.
//
// One rule per file and not /assets/*: Cloudflare applies a rule to its 404 answers too. Just after a deploy a server
// can answer 404 for a new file, and with /assets/* a browser would keep that 404 for a year. A server that does not
// have the file yet does not have its rule either, so that 404 is asked for again.

import { appendFileSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

/** Cloudflare reads this many rules and no more. */
const MAX_RULES = 100

export function headers(): Plugin {
  let outDir = 'dist'
  return {
    name: 'portfolio-headers',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    writeBundle(_, bundle) {
      const file = join(outDir, '_headers')
      const written = readFileSync(file, 'utf8').match(/^\//gm)?.length ?? 0
      // The largest first: if there are ever too many, the small ones are the ones checked with the server again.
      const assets = Object.keys(bundle)
        .filter((name) => name.startsWith('assets/'))
        .sort((a, b) => statSync(join(outDir, b)).size - statSync(join(outDir, a)).size)
        .slice(0, MAX_RULES - written)
      appendFileSync(file, assets.map((name) => `/${name}\n  Cache-Control: public, max-age=31536000, immutable\n`).join(''))
    },
  }
}
