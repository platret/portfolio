// Pure data: no imports from the bundler, the DOM or React.

export type HistoryItem = {
  /** Four digits: '2026'. Entries are in display order; entries of one year are shown together. */
  year: string
  /** Optional, shown beside the kind: 'October'. */
  month?: string
  title: string
  detail: string
  /** Gives the card its colour: orange for a competition, black for something I built, white for a milestone. */
  kind: 'competition' | 'built' | 'milestone'
  /** The result in two or three characters, set huge on the card: '1st', '24h'. */
  figure?: string
  /** A few words set large at the foot of a card that has no picture. */
  words?: string[]
  /** Slug of the app whose screens the card shows. */
  app?: string
  /** Not happened yet: an outline instead of a filled card. */
  upcoming?: boolean
  /** App path that turns the title into a link: '/apps/sponsuno', '/competitions#zentralhack'. */
  to?: string
}

/** One line per year, shown under the big number. */
export const chapters: Record<string, string> = {
  '2022': 'The first lines of code.',
  '2024': 'The first real team.',
  '2026': 'The year it all happened.',
  '2027': 'Still to come.',
}

export const history: HistoryItem[] = [
  {
    year: '2022',
    title: 'Foundations',
    kind: 'milestone',
    words: ['HTML', 'CSS', 'JavaScript'],
    detail: 'First real code. Programming basics, HTML and CSS, then JavaScript. Enough small projects to know this was the direction.',
  },
  {
    year: '2024',
    title: 'Apprenticeship at UBS',
    kind: 'milestone',
    words: ['React', 'TypeScript', 'Java', 'Spring Boot'],
    detail: 'Started the application development apprenticeship in Zurich. Frontend work in React and TypeScript, backend in Java and Spring Boot, real teams, real reviews.',
  },
  {
    year: '2026',
    title: 'Regional ICT Championships',
    kind: 'competition',
    figure: '4th',
    detail: 'Placed 4th in Zurich and 11th in Switzerland.',
    to: '/competitions#regional-championships',
  },
  {
    year: '2026',
    title: 'ICT Skills Battle, winner',
    kind: 'competition',
    figure: '1st',
    detail: 'First place. A Killer Sudoku desktop app in Electron, React and SQLite built under competition time pressure.',
    to: '/competitions#ict-skills-battle',
  },
  {
    year: '2026',
    title: 'SentieroAlpino',
    kind: 'built',
    detail: 'Built a frontend for a course hiking API in plain JavaScript, with every business rule checked in the browser.',
  },
  {
    year: '2026',
    title: 'Youngpreneurs',
    kind: 'milestone',
    detail: 'Joined Youngpreneurs as an entrepreneur. Scoping products, pricing them, pitching them.',
  },
  {
    year: '2026',
    title: 'Sponsuno',
    kind: 'built',
    app: 'sponsuno',
    detail: 'Started a sponsoring startup with a team of four. Built sponsuno.ch, its design system and the pipeline that ships it.',
    to: '/apps/sponsuno',
  },
  {
    year: '2026',
    title: 'ZentralHack, ROCHADE',
    kind: 'competition',
    figure: '24h',
    app: 'rochade',
    detail: '24 hours, one housing problem. Shipped a solver, an iPhone app and a live dashboard, then pitched it in two minutes.',
    to: '/competitions#zentralhack',
  },
  {
    year: '2026',
    title: 'Tabbit',
    kind: 'built',
    app: 'tabbit',
    detail: 'Shipped my first Mac app as open source: free AI autocomplete for every app, running on the Mac itself. Swift, SwiftUI and a local model.',
    to: '/apps/tabbit',
  },
  {
    year: '2026',
    title: 'Backstage',
    kind: 'built',
    app: 'backstage',
    detail: 'Gave AI agents their own hidden desktop on the Mac. An open-source fork of Atlas, reworked so it recovers when something goes wrong. Rust and Swift.',
    to: '/apps/backstage',
  },
  {
    year: '2027',
    title: 'National final',
    kind: 'competition',
    detail: 'ICT Skills national finalist. Up next.',
    upcoming: true,
    to: '/competitions#national-final',
  },
]
