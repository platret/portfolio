// Pure data: no imports from the bundler, the DOM or React.
// ZentralHack 2026 and what came out of it. A file of its own, so that only the Competitions page loads it:
// competitions.ts is read by the home page too. Nothing else on the site names the project.

import type { Staged } from './apps.ts'

export type Hackathon = {
  event: string
  track: string
  month: string
  team: string
  name: string
  title: string[]
  /** What it does. */
  text: string
  /** What we built in the 24 hours, and the rule behind it. */
  built: string
  beats: { label: string; detail: string }[]
  stack: string[]
  /** The first one is the way in: the page of the project. */
  links: { label: string; href: string }[]
  /** Me at the event. Square; `small` is the same picture 900 px wide. */
  photo: { file: string; small: string; size: number; alt: string }
  /** The website and the iPhone app, each on a stage of its own. Their smaller copies are drawn by `npm run shots`. */
  stages: { web: Staged; phones: Staged }
}

const card = { tint: '#a9d3cb' }

export const hackathon: Hackathon = {
  event: 'ZentralHack 2026',
  track: 'EntrepreneurSkills Challenge · SDG 11',
  month: 'October 2026',
  team: 'With Francesco Rocca',
  name: 'ROCHADE',
  title: ['Renovate without', 'evicting anyone.'],
  text: 'When a housing cooperative renovates, residents move into temporary flats for months. ROCHADE works out who moves where and when, rebuilds the plan the moment a construction phase shifts, and says exactly what is missing when no plan fits.',
  built:
    'Francesco and I built the solver, the iPhone app and the website in those 24 hours, on one database and one TypeScript package. When not everyone fits, the plan with the fewest conflicts wins, and every household left over is told which flat is missing.',
  beats: [
    { label: 'Problem', detail: 'Renovations push tenants out. Cooperatives juggle the temporary flats by hand.' },
    { label: 'Solver', detail: 'An allocation solver that replans in place and explains every conflict.' },
    { label: 'Two apps', detail: 'An iPhone app for residents and a web dashboard for the cooperative.' },
    { label: 'Live sync', detail: 'Shift a phase on the dashboard; about two seconds later the resident’s phone updates.' },
    { label: 'Pitch', detail: 'Two minutes on stage, a working MVP, and 24 passing tests behind it.' },
  ],
  stack: ['Expo', 'React 19', 'Supabase realtime', 'TypeScript', 'Vite 8'],
  links: [
    { label: 'Live site', href: 'https://roschade.alexplatret.com' },
    { label: 'Code', href: 'https://github.com/platret/ROCHADE' },
  ],
  photo: {
    file: 'images/rochade/zentralhack.webp',
    small: 'images/rochade/zentralhack-900.webp',
    size: 1600,
    alt: 'Alex with a name badge, next to the lit ZentralHack 26 sign',
  },
  stages: {
    web: {
      card,
      screenshots: [
        {
          file: 'images/rochade/web.jpg',
          alt: 'ROCHADE website: “Sanieren, ohne jemanden rauszuwerfen” above a live plan of three houses',
          frame: 'browser',
        },
      ],
    },
    phones: {
      card,
      screenshots: [
        {
          file: 'images/rochade/mein-umzug.jpg',
          alt: 'ROCHADE iPhone app: a resident’s move with status, dates and checklist',
          frame: 'phone',
          width: 603,
          height: 1311,
        },
        {
          file: 'images/rochade/siedlung.jpg',
          alt: 'ROCHADE iPhone app: the estate view with the renovation phases as a timeline',
          frame: 'phone',
          width: 603,
          height: 1311,
        },
      ],
    },
  },
}
