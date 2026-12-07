// Pure data: no imports from the bundler, the DOM or React.

export type Figure = { value: number; suffix: string; caption: string; detail: string; to?: string }

/** Written as it happened: the same results as content/competitions.ts. Never round a placement up. */
export const RESULTS: Figure[] = [
  { value: 1, suffix: 'st', caption: 'ICT Skills Battle 2026', detail: 'Application Development, won with a Killer Sudoku desktop app.', to: '/competitions#ict-skills-battle' },
  { value: 4, suffix: 'th', caption: 'Regional ICT Championships 2026', detail: '4th in Zurich, 11th in Switzerland.' },
  { value: 24, suffix: 'h', caption: 'ZentralHack 2026', detail: 'From idea to a working MVP: ROCHADE, two apps and a solver.', to: '/competitions#zentralhack' },
  { value: 2027, suffix: '', caption: 'National final', detail: 'Qualified for the ICT Skills national final.', to: '/competitions#national-final' },
]
