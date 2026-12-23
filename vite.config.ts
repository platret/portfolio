import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { seo } from './scripts/seo.ts'

// Libraries get chunks of their own: they change far less often than the site, so a content
// edit does not make returning visitors download React, Motion or GSAP again.
const VENDOR: [name: string, test: RegExp][] = [
  ['react', /node_modules\/(react|react-dom|scheduler)\//],
  ['motion', /node_modules\/(framer-motion|motion-dom|motion-utils)\//],
  ['gsap', /node_modules\/(gsap|lenis)\//],
  // Only the globe on the About page uses three, and only through import(): it is never in the first download.
  ['three', /node_modules\/three\//],
]

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), seo()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: VENDOR.map(([name, test]) => ({ name, test })) },
      },
    },
  },
})
