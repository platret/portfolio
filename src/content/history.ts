// Pure data: no imports from the bundler, the DOM or React.

export type HistoryItem = {
  /** Four digits: '2026'. Entries are in display order; entries of one year are shown together. */
  year: string
  /** Optional, shown beside the kind: 'October'. Only where a public source gives it: the page of the event,
   *  the first release or the first deployment. Such a source says when something came out, not when I started. */
  month?: string
  /** What happened in that month, said in place of 'Built': 'Released, May'. */
  stage?: 'Released' | 'Online'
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

const KIND: Record<HistoryItem['kind'], string> = { competition: 'Competition', built: 'Built', milestone: 'Milestone' }

/** The small line above a title: 'Competition, March', 'Released, December', 'Milestone', 'Up next'. */
export const kindLine = (item: HistoryItem): string =>
  item.upcoming ? 'Up next' : [item.stage ?? KIND[item.kind], item.month].filter(Boolean).join(', ')

/** The anchor of a step: '/history#switchboard'. */
export const stepId = (item: HistoryItem): string => item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')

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
    month: 'March',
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
    month: 'May',
    stage: 'Online',
    title: 'SentieroAlpino',
    kind: 'built',
    words: ['HTML', 'CSS', 'REST API'],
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
    month: 'September',
    stage: 'Online',
    title: 'Lernspur',
    kind: 'built',
    app: 'lernspur',
    detail: 'Put the preview of my learning journal for apprentices online. The app itself is native SwiftUI, for the iPhone.',
    to: '/apps/lernspur',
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
    month: 'October',
    title: 'ZentralHack',
    kind: 'competition',
    figure: '24h',
    detail: '24 hours, one housing problem. Shipped a solver, an iPhone app and a live dashboard, then pitched it in two minutes.',
    to: '/competitions#zentralhack',
  },
  {
    year: '2026',
    month: 'November',
    stage: 'Released',
    title: 'Switchboard',
    kind: 'built',
    words: ['TypeScript', 'SwiftUI'],
    detail: 'One place to run, watch and approve Claude agents, with apps for the Mac, the iPhone and the web.',
    to: '/apps/switchboard',
  },
  {
    year: '2026',
    month: 'December',
    stage: 'Released',
    title: 'Tabbit',
    kind: 'built',
    app: 'tabbit',
    detail: 'Shipped a Mac app as open source: free AI autocomplete for every app, running on the Mac itself. Swift, SwiftUI and a local model.',
    to: '/apps/tabbit',
  },
  {
    year: '2026',
    month: 'December',
    stage: 'Released',
    title: 'Backstage',
    kind: 'built',
    app: 'backstage',
    detail: 'Gave AI agents their own hidden desktop on the Mac. An open-source fork of Atlas, reworked so it recovers when something goes wrong. Rust and Swift.',
    to: '/apps/backstage',
  },
  {
    year: '2026',
    month: 'December',
    stage: 'Released',
    title: 'Runespike',
    kind: 'built',
    app: 'runespike',
    detail: 'Built item advice that reacts to the enemy team into a League of Legends overlay for Windows, based on the open-source NexisOverlay. TypeScript, React and Rust.',
    to: '/apps/runespike',
  },
  {
    year: '2027',
    title: 'National final',
    kind: 'competition',
    detail: 'ICT Skills national finalist.',
    upcoming: true,
    to: '/competitions#national-final',
  },
]
