import type { MarkId } from './marks.ts'

export type NowItem = {
  label: string
  value: string
  clock?: string
  /** App path that turns the value into a link: '/competitions#zentralhack'. */
  to?: string
}

export type Fact = {
  label: string
  list: string[]
}

export const GITHUB_URL = 'https://github.com/platret'
export const LINKEDIN_URL = 'https://ch.linkedin.com/in/alex-platret-087b2b351'
export const X_URL = 'https://x.com/alexplatret'

/** Where the week goes. Written as it is: no titles the work does not carry. */
export const roles = [
  { years: '2024 – Now', role: 'Apprentice', where: 'UBS, Zurich · application development', tags: ['React', 'TypeScript', 'Java'] },
  { years: '2026 – Now', role: 'Sponsuno', where: 'Looking after the tech · Youngpreneurs', tags: ['Design system', 'Pipeline', 'Product'] },
  { years: '2022 – Now', role: 'Side projects', where: 'Evenings and weekends', tags: ['SwiftUI', 'Web apps', 'AI workflows'] },
]

// Image paths are relative to public/ and resolved in components with asset().

export const site = {
  name: 'Alex',
  /** Full name for search engines (JSON-LD on the home page). The site itself says Alex. */
  fullName: 'Alex Platret',
  nameLines: ['Alex'],
  role: 'Full-stack developer',
  employer: 'Apprentice at UBS',
  location: 'Zurich, CH',
  email: 'platret.alex@gmail.com',
  /** The toast after copying the email address. */
  copiedEmail: 'Email copied. Talk soon.',
  status: { label: 'Now building', value: 'Sponsuno', to: '/apps/sponsuno' },
  intro:
    'Frontend is where I spend most of my time. I build considered interfaces in React and TypeScript, and take projects from the first screen to the backend behind it. Apprentice at UBS in Zurich by day; on the side I am building a startup, shipping iOS apps and pitching hackathon prototypes.',
  portrait: { src: 'images/alex-portrait.webp', alt: 'Alex, smiling, in a dark jumper' },
  now: [
    { label: 'Location', value: 'Zurich, CH', clock: 'Europe/Zurich' },
    { label: 'Currently', value: 'Building Sponsuno at Youngpreneurs', to: '/apps/sponsuno' },
    { label: 'Day job', value: 'Apprentice at UBS' },
    { label: 'Latest', value: 'Backstage, a second Mac desktop for AI agents', to: '/apps/backstage' },
    { label: 'Building', value: 'iOS apps & AI workflows' },
    { label: 'Next', value: 'ICT Skills national final, 2027', to: '/competitions#national-final' },
  ] as NowItem[],
  about: {
    heading: ['Frontend,', 'mostly.'],
    text: 'I care about how an interface feels, down to the easing curve and the empty state. I also dabble in full-stack: Java backends, native iOS apps, AI agent pipelines and automated workflows. I like building the whole application and figuring out how the pieces fit together.',
  },
  facts: [
    { label: 'Languages', list: ['TypeScript', 'Java', 'Swift'] },
    { label: 'Tools', list: ['React', 'Spring Boot', 'SwiftUI'] },
  ] as Fact[],
  /** `mark` is the logo that stands in front of the name in the footer (src/content/marks.ts). */
  links: [
    { label: 'GitHub', href: GITHUB_URL, mark: 'github' },
    { label: 'LinkedIn', href: LINKEDIN_URL, mark: 'linkedin' },
    { label: 'X', href: X_URL, mark: 'x' },
  ] satisfies { label: string; href: string; mark: MarkId }[],
}
