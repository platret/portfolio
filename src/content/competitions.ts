// Pure data: no imports from the bundler, the DOM or React.
// Results are written exactly as they happened. Never round a placement up.

export type Competition = {
  /** Anchor on /competitions and the value of App.competition. */
  id: 'ict-skills-battle' | 'regional-championships' | 'zentralhack' | 'national-final'
  /** Left side of the results row: 'ICT Skills Battle'. */
  name: string
  /** The number that counts up in the results row: 2026, 24, 2027. */
  figure: number
  /** The words after the number: 'Winner', 'hours to an MVP', 'ICT Skills'. */
  note: string
  upcoming?: boolean
  /** The result in the dock: '1st', '24h', '2027'. */
  short: string
  /** The name beside it, two words at most. */
  dock: string
  /** The block under the results. ZentralHack has none: its block is the Hackathon section (hackathon.ts).
   *  A competition with nothing more to say than its result has none either. */
  block?: {
    /** The label row that opens the block, left and right: ['ICT Skills Battle', '2026']. */
    label: [string, string]
    /** Accent label above the heading. Leave out when the label row already says it all. */
    kicker?: string
    /** Heading, one string per line. */
    title: string[]
    text: string
    /** Slug of the app this produced, if it has a page. Renders a link to it and its first screenshots. */
    app?: string
  }
}

/** Order of the results rows and of the blocks. The first place leads, the rest follow as they happened. */
export const competitions: Competition[] = [
  {
    id: 'ict-skills-battle',
    name: 'ICT Skills Battle',
    figure: 2026,
    note: 'Winner',
    short: '1st',
    dock: 'Skills Battle',
    block: {
      label: ['ICT Skills Battle', '2026'],
      kicker: 'Winner, Application Development',
      title: ['First place,', 'under pressure.'],
      text: 'A Killer Sudoku desktop app in Electron, React and SQLite, built under competition time pressure.',
    },
  },
  {
    id: 'regional-championships',
    name: 'Regional ICT Championships',
    figure: 2026,
    note: '4th in Zurich, 11th in Switzerland',
    short: '4th',
    dock: 'Regionals',
  },
  { id: 'zentralhack', name: 'ZentralHack', figure: 24, note: 'hours to an MVP', short: '24h', dock: 'ZentralHack' },
  {
    id: 'national-final',
    name: 'National finalist',
    figure: 2027,
    note: 'ICT Skills',
    short: '2027',
    dock: 'National final',
    upcoming: true,
    block: {
      label: ['Up next', '2027'],
      title: ['National final.'],
      text: 'Qualified for the ICT Skills national final.',
    },
  },
]

/** Placements at the Regional ICT Championships 2026, drawn as two ladders. Best place first. */
export const ranks: { where: string; place: number }[] = [
  { where: 'Zurich', place: 4 },
  { where: 'Switzerland', place: 11 },
]

/** A startup programme, shown at the end of the page and kept apart from the results:
 *  it is a course, not a contest, and there is no placement to report. */
export type Programme = {
  /** Anchor on /competitions. */
  id: string
  /** Accent label above the heading. */
  kicker: string
  /** Heading, one string per line. */
  title: string[]
  text: string
  link?: { label: string; href: string }
}

export const programme: Programme = {
  id: 'youngpreneurs',
  kicker: 'Youngpreneurs Zurich 2026/27',
  title: ['Sponsuno,', 'at Youngpreneurs.'],
  text: 'Youngpreneurs is a startup programme, not a contest, so there is no result to report here. I am building Sponsuno in it with a team of four, and I look after the technology. Sponsuno matches athletes and clubs in sport and culture with sponsors from their own region. The platform is not live yet. The website is.',
  link: { label: 'Visit sponsuno.ch', href: 'https://sponsuno.ch' },
}
