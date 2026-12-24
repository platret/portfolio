// The one door to the live globe for the page. No three and no React in here: three is reached
// through import() below, so it is downloaded only when somebody asks for the globe, and a failed
// download (offline, an old browser, a deploy in between) ends here and not in the page's error
// boundary. Whatever goes wrong, the still picture stays.

import { loadAtlas } from './data.ts'
import type { GlobeHandle, GlobeOptions } from './engine.ts'

export type { Atlas } from './data.ts'
export type { GlobeDebug, GlobeHandle, GlobeOptions, PointerMark } from './engine.ts'

export type MountedGlobe = {
  /** The handle once the first frame is on screen, or null when there will be no live globe. Never rejects. */
  ready: Promise<GlobeHandle | null>
  /** Stops the loading or the globe, whichever it is, and releases everything. Safe to call twice. */
  destroy(): void
}

/** True when the browser hands out a WebGL 2 context, which is what three draws with. The test context is given back at once. */
function canDraw(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}

/**
 * Loads the engine and the baked data side by side and starts the globe in `root`.
 * `atlasUrl` is asset('globe/atlas.bin'). Call it from one effect and call destroy() in its cleanup:
 * a second call after a destroy starts clean (React runs effects twice in development).
 */
export function mountGlobe(root: HTMLElement, atlasUrl: string, options: GlobeOptions): MountedGlobe {
  let dead = false
  let handle: GlobeHandle | null = null
  const stop = new AbortController()
  const ready = (async () => {
    try {
      // No WebGL 2, no globe: asked here, three is not downloaded for nothing and does not write its
      // own errors to the console. The still picture is the whole globe then.
      if (!canDraw()) return null
      const [engine, atlas] = await Promise.all([import('./engine.ts'), loadAtlas(atlasUrl, stop.signal)])
      if (dead || !atlas) return null
      handle = engine.createGlobe(root, atlas, options)
      if (await handle.ready) return handle
      handle.destroy()
      handle = null
      return null
    } catch {
      return null
    }
  })()
  return {
    ready,
    destroy() {
      dead = true
      stop.abort()
      handle?.destroy()
      handle = null
    },
  }
}
