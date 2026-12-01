// Pure data: no imports from the bundler, the DOM or React.
// Where the share cards live, under public/. scripts/og.ts draws them, scripts/seo.ts writes the
// meta tags into the built HTML, src/lib/head.ts keeps them right while you navigate, and
// scripts/check-content.ts checks every app has one.

export const OG_SIZE = { width: 1200, height: 630 }
export const ogSitePath = 'og/site.jpg'
export const ogAppPath = (slug: string) => `og/apps/${slug}.jpg`
