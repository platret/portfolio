import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { headers } from './scripts/headers.ts'
import { pressKits } from './scripts/press.ts'
import { preload } from './scripts/preload.ts'
import { seo } from './scripts/seo.ts'

// Libraries get chunks of their own: they change far less often than the site, so a content
// edit does not make returning visitors download React, Motion or Lenis again.
const VENDOR: [name: string, test: RegExp][] = [
  ['react', /node_modules\/(react|react-dom|scheduler)\//],
  ['motion', /node_modules\/(framer-motion|motion-dom|motion-utils|lenis)\//],
  // Only the globe on the About page uses three, and only through import(): it is never in the first download.
  ['three', /node_modules\/three\//],
]

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), pressKits(), seo(), preload(), headers()],
  build: {
    // three is one library in one chunk of about 540 kB (133 kB gzipped) that only the globe asks
    // for, after the page is up. It cannot be made smaller by splitting, so the warning starts above it.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: VENDOR.map(([name, test]) => ({ name, test })) },
      },
    },
  },
})
