// Pure data: no imports from the bundler, the DOM or React.
// `npm run check` reads this file with Node and fails the build when an image is missing,
// a size is wrong or a tagline is too long. Run it after every edit.

/** The seven precise kinds. The index groups them into the five SHELVES below. */
export type AppKind = 'ios' | 'mac' | 'web' | 'game' | 'desktop' | 'tool' | 'extension'

/** How a screenshot is framed on the app page. */
export type ShotFrame = 'phone' | 'browser' | 'desktop' | 'none'

export type AppShot = {
  /** Path under public/, e.g. 'images/apps/afterdrop/01-menu.jpg'. */
  file: string
  /** Required. What is on the screen, in one sentence, for people who cannot see it. */
  alt: string
  frame: ShotFrame
  /** One sentence shown under the frame. Leave out for no caption. */
  caption?: string
  /** Pixel size. Needed only when it differs from the frame default
   *  (phone 900x1956, browser 1440x900, desktop 1600x1000) and always for frame 'none'. */
  width?: number
  height?: number
  /** Browser frame only: the address shown in the frame. Defaults to the address of liveUrl. */
  domain?: string
  /** Browser frame only: a short muted MP4 loop under public/ that plays in place of the screenshot.
   *  `file` stays the poster and what people with reduced motion see. Same size as `file`, a few
   *  hundred kB: ffmpeg -i in.mov -vf fps=30 -c:v libx264 -crf 24 -movflags +faststart -an out.mp4 */
  video?: string
}

export type App = {
  /** URL segment: /apps/<slug>. Lowercase letters, digits, hyphens. Never change it once published. */
  slug: string
  name: string
  /** One sentence, 80 characters or fewer. Shown in the index row and under the name. */
  tagline: string
  /** Paragraphs separated by a blank line ('\n\n'). */
  description: string
  /** Four digits, as text: '2026'. */
  year: string
  kind: AppKind
  /** Shown joined with ' / ': ['iPhone (iOS 17+)', 'Web preview']. */
  platforms: string[]
  stack: string[]
  /** Free text, shown as written: 'Live', 'Preview, not yet on the App Store'. */
  status: string
  /** Three to five short lines. */
  highlights: string[]
  /** Public repository URL. Leave out when there is none or it is private. */
  repoUrl?: string
  /** Public URL of the running app, its site or its web preview. */
  liveUrl?: string
  /** A download, a release with a build in it, or a store page. Needs installLabel.
   *  A release that only holds the source is not an install: link the repository instead. */
  installUrl?: string
  /** The words shown in the Install row: 'Download DMG from GitHub Releases'. */
  installLabel?: string
  /** True when the code exists but is private. Shows 'Private repository' instead of a link. */
  isPrivateRepo: boolean
  /** Path under public/, e.g. 'images/apps/afterdrop/icon.png'. Leave out for the lettered plate. */
  icon?: string
  /** Any number, including none. Order is display order. */
  screenshots: AppShot[]

  /** One or two characters for the lettered plate. Defaults to the first character of name. */
  monogram?: string
  /** Position of the icon in the Apps row on the home page: 1 is first. Eight at most, no number twice. */
  featured?: number
  /** Id of an entry in competitions.ts when the app was built for one. */
  competition?: string
  /** Two short paragraphs under the description: what I built and one decision I stand by. */
  story?: { built: string; choice: string }
}

export const KIND_LABEL: Record<AppKind, string> = {
  ios: 'iPhone app',
  mac: 'Mac menu bar app',
  web: 'Web app',
  game: 'Browser game',
  desktop: 'Desktop app',
  tool: 'Developer tool',
  extension: 'Browser extension',
}

export type Shelf = { id: string; label: string; kinds: readonly AppKind[] }

/** The filter and the groups of the index. Order is display order. A shelf with no apps is not shown. */
export const SHELVES = [
  { id: 'iphone', label: 'iPhone', kinds: ['ios'] },
  { id: 'web', label: 'Web', kinds: ['web'] },
  { id: 'games', label: 'Games', kinds: ['game'] },
  { id: 'desktop', label: 'Desktop', kinds: ['mac', 'desktop'] },
  { id: 'tools', label: 'Tools', kinds: ['tool', 'extension'] },
] as const satisfies readonly Shelf[]

export type ShelfId = (typeof SHELVES)[number]['id']

/** Slugs of the apps shown large at the top of the Apps page, in this order. */
export const NOTABLE: readonly string[] = ['sponsuno', 'switchboard', 'lernspur']

/** Pixel size a screenshot is assumed to have when it declares none. */
export const SHOT_DEFAULT_SIZE: Record<ShotFrame, { width: number; height: number } | null> = {
  phone: { width: 900, height: 1956 },
  browser: { width: 1440, height: 900 },
  desktop: { width: 1600, height: 1000 },
  none: null,
}

/** Order inside a shelf is the order here. Move an entry to reorder the index. */
export const apps: App[] = [
  // iPhone

  {
    slug: 'lernspur',
    name: 'Lernspur',
    tagline: 'A local learning journal for apprentices, from quick note to report.',
    description:
      'An apprenticeship is full of small things worth remembering. Lernspur is a native iPhone app that gives them a home: save a note, photo or voice memo first, and sort it into modules and competences later. From those entries come weekly goals, reviews and learning reports structured after IPERKA, with PDF export.\n\nThe app is not on the App Store yet. The preview website shows the real screens with example content.',
    year: '2026',
    kind: 'ios',
    platforms: ['iPhone', 'Web preview'],
    stack: ['SwiftUI', 'SQLite', 'StoreKit 2', 'TypeScript', 'Vite'],
    status: 'Preview, not yet on the App Store',
    highlights: [
      'Capture a note, photo or voice memo and organise it later',
      'Weekly goals and reviews of what I learned',
      'Learning reports structured after IPERKA, exported as PDF',
      'Stored locally in SQLite: no account, no tracking, no cloud sync',
    ],
    repoUrl: 'https://github.com/platret/lernspur-preview',
    liveUrl: 'https://lernspur.alexplatret.com',
    isPrivateRepo: false,
    icon: 'images/apps/lernspur/icon.png',
    featured: 4,
    story: {
      built: 'A native SwiftUI app for capturing notes, revisiting learning and writing structured reports, with PDF export.',
      choice: 'Save first, organise later. The journal lives locally in SQLite, so capturing a thought does not depend on a server.',
    },
    screenshots: [
      {
        file: 'images/apps/lernspur/01-capture.png',
        alt: 'Lernspur capture screen with a note field, photo and voice memo controls',
        frame: 'phone',
        width: 1206,
        height: 2622,
        caption: 'Save a thought, photo or voice memo. Organise it later.',
      },
      {
        file: 'images/apps/lernspur/04-goals.jpg',
        alt: 'Lernspur weekly goals screen with one completed goal and a button to set another',
        frame: 'phone',
        caption: 'Weekly goals, one step after the other.',
      },
      {
        file: 'images/apps/lernspur/02-cards.png',
        alt: 'Lernspur practice screen showing a database JOIN question and its answer',
        frame: 'phone',
        width: 1206,
        height: 2622,
        caption: 'Practice cards, part of an optional Plus subscription that is not on sale yet.',
      },
    ],
  },
  {
    slug: 'what-was-that',
    name: 'What Was That?',
    tagline: 'An iPhone app for recommendations from friends, and who gave them.',
    description:
      'What Was That? is a native SwiftUI iPhone app for the things friends tell me I would love: films, food, games and places, each saved with the person and a short note. When nobody knows what to do, Pick for me draws a random idea I have not tried yet.\n\nEverything stays on the device, with collections that can be shared as a file and configurable Home Screen widgets. The app is not on the App Store. The source is public and builds with Xcode, and the website shows the screens.',
    year: '2026',
    kind: 'ios',
    platforms: ['iPhone (iOS 26+)', 'Web preview'],
    stack: ['Swift', 'SwiftUI', 'WidgetKit', 'App Intents', 'HTML/CSS/JS', 'Cloudflare', 'GitHub Pages'],
    status: 'Source release, not on the App Store',
    highlights: [
      'Saves each recommendation with the friend, a note and an optional link',
      'Pick for me chooses a random untried idea, optionally by category',
      'Small and medium Home Screen widgets with category, collection and colour',
      'Local JSON storage, no account, no network requests from the app',
    ],
    repoUrl: 'https://github.com/platret/what-was-that',
    liveUrl: 'https://whatwasthat.alexplatret.com',
    isPrivateRepo: false,
    icon: 'images/apps/what-was-that/icon.png',
    featured: 5,
    screenshots: [
      { file: 'images/apps/what-was-that/01-saved.jpg', alt: 'Saved recommendations list with category filters and the friend who suggested each one', frame: 'phone' },
      { file: 'images/apps/what-was-that/02-detail.jpg', alt: "Detail view of a film recommendation with the friend's note", frame: 'phone' },
      { file: 'images/apps/what-was-that/03-pick-for-me.jpg', alt: 'Pick for me screen that draws a random untried idea', frame: 'phone' },
      { file: 'images/apps/what-was-that/04-collections.jpg', alt: 'Collections screen with two example collections', frame: 'phone' },
    ],
  },
  {
    slug: 'is-it-raining-on-me',
    name: 'Is it raining on me?',
    tagline: 'One screen that answers whether it rains at your spot in the next 90 minutes.',
    description:
      'Is it raining on me? answers one question with a yes or a no for my exact position, plus a short timeline of the next 90 minutes. The native SwiftUI iPhone app reads the public precipitation radar of the Deutscher Wetterdienst, which covers Germany and parts of neighbouring countries including northern Switzerland, and shows no answer at all when the radar has no data.\n\nThere are Home Screen and Lock Screen widgets and a matching web preview. The iPhone app is not released yet. The web preview is live.',
    year: '2026',
    kind: 'ios',
    platforms: ['iPhone (iOS 17+)', 'Web preview'],
    stack: ['Swift', 'SwiftUI', 'WidgetKit', 'CoreLocation', 'DWD radar WMS', 'HTML/CSS/JS', 'Cloudflare', 'GitHub Pages'],
    status: 'Web preview live, iPhone app not released',
    highlights: [
      'Yes or no for the current GPS position, with a 90 minute radar timeline',
      'Radar data from the Deutscher Wetterdienst, no model forecast fallback',
      'Home Screen and Lock Screen widgets',
      'No account, ads, tracking SDKs, backend or API keys',
    ],
    repoUrl: 'https://github.com/platret/is-it-raining-on-me',
    liveUrl: 'https://isitraining.alexplatret.com',
    isPrivateRepo: false,
    icon: 'images/apps/is-it-raining-on-me/icon.png',
    featured: 6,
    screenshots: [
      { file: 'images/apps/is-it-raining-on-me/01-dry.jpg', alt: 'Dry state: a large No and the line Dry for the next 90 minutes', frame: 'phone' },
      { file: 'images/apps/is-it-raining-on-me/02-rain.jpg', alt: 'Rain state: a large Yes with a bar timeline showing rain easing in about 40 minutes', frame: 'phone' },
    ],
  },
  {
    slug: 'thek',
    name: 'Thek',
    tagline: 'Homework and reminders in one calm iPhone app.',
    description:
      'Thek is Swiss German for school bag. It is an iPhone dashboard for homework, tests and dates. Tasks come in through calendar links, pasted lists or a typed line such as "Mathe bis morgen 8:00", and local notifications bundle everything into a morning and an evening check-in.\n\nEverything stays on the phone, with no account and no server.',
    year: '2026',
    kind: 'ios',
    platforms: ['iPhone'],
    stack: ['Swift', 'SwiftUI', 'SwiftData', 'UserNotifications'],
    status: 'Prototype, runs in the simulator',
    highlights: [
      'A Today view with a seven-day strip and an Agenda view, day by day',
      'Import through .ics calendar links or pasted lists',
      'Understands typed dates in several languages',
      'Morning and evening check-ins as local notifications',
    ],
    isPrivateRepo: false,
    icon: 'images/apps/thek/icon.png',
    screenshots: [],
  },

  // Web

  {
    slug: 'sponsuno',
    name: 'Sponsuno',
    tagline: 'Matching athletes and clubs with sponsors from their own region.',
    description:
      'Sponsuno is the startup I am building with a team of four in the Youngpreneurs Zurich programme. The planned platform pairs athletes, sport clubs and culture clubs with sponsors from their region, starting in German-speaking Switzerland.\n\nThe product itself is not live yet. What is public so far is the website: one page with the problem, how it works, who it is for, the team and the questions people ask, ending in a waitlist.',
    year: '2026',
    kind: 'web',
    platforms: ['Web'],
    stack: ['React 19', 'TypeScript', 'Vite 8', 'WebGL', 'Motion', 'Cloudflare Workers', 'Durable Objects', 'Playwright'],
    status: 'Pre-launch, live site',
    highlights: [
      'Hero with a WebGL dot field like a scoreboard: a slow wave, dots that swell around the pointer, and a pause button',
      'Own design system «Entwurf D1»: Tintenblau, Hafer and Bernstein, Unbounded and DM Sans, square corners and pitch lines',
      'One illustration system of eight SVG drawings that draw themselves in on scroll, about 86 KB of JavaScript on first load',
      'Waitlist with double opt-in on a Cloudflare Worker, rate-limited by a Durable Object, deployed on every push to main',
    ],
    repoUrl: 'https://github.com/platret/sponsuno',
    liveUrl: 'https://sponsuno.ch',
    isPrivateRepo: false,
    icon: 'images/apps/sponsuno/icon.png',
    featured: 2,
    story: {
      built: 'The whole public side: sponsuno.ch with its design system, logo and drawings, the waitlist backend and the deploy pipeline on Cloudflare.',
      choice: 'Calm over clever. After several louder rounds the site kept one ambient motion, the dot field. Everything else only moves when it explains something.',
    },
    screenshots: [
      {
        file: 'images/apps/sponsuno/01-home.jpg',
        video: 'images/apps/sponsuno/01-home.mp4',
        alt: 'Sponsuno hero: “Sponsoring, das zusammenpasst.” in large type on ink blue; the dots of the grid behind it swell where the pointer moves',
        frame: 'browser',
        caption: 'The hero: one big line, and a WebGL dot field that leans towards your pointer.',
      },
      {
        file: 'images/apps/sponsuno/02-heute.jpg',
        alt: 'Sponsuno “Heute” section: the title on the left, three numbered findings from interviews on the right',
        frame: 'browser',
        caption: 'What athletes and a tennis coach told us in interviews, boiled down to three points.',
      },
      {
        file: 'images/apps/sponsuno/03-mit-sponsuno.jpg',
        alt: '“Vom Profil zum passenden Partner”: a horizontal row of cards with simple drawings and arrow buttons',
        frame: 'browser',
        caption: 'How it works as a row of cards to flip through, each with its own drawing.',
      },
      {
        file: 'images/apps/sponsuno/04-fuer-wen.jpg',
        alt: '“Für wen Sponsuno gemacht ist”: four cards for athletes, sport clubs, culture clubs and companies, each with a drawing',
        frame: 'browser',
        caption: 'Four audiences, four drawings: a jersey, a pitch, a staff of notes and a shop front.',
      },
      {
        file: 'images/apps/sponsuno/05-warteliste.jpg',
        alt: 'Sponsuno waitlist on ink blue: large title, a segmented role picker and an email field with an orange button',
        frame: 'browser',
        caption: 'The waitlist: pick a role, leave an address, confirm by email.',
      },
      {
        file: 'images/apps/sponsuno/06-404.jpg',
        alt: 'Sponsuno 404 page: “4 centre circle 4”, a ball rolled out of play, a linesman’s flag and the title “Abseits.”',
        frame: 'browser',
        caption: 'The 404 page is offside: the ball rolled out and the flag is up.',
      },
    ],
  },
  {
    slug: 'rochade',
    name: 'ROCHADE',
    tagline: 'Temporary-flat planning for housing cooperatives that renovate.',
    description:
      'When a housing cooperative renovates a building, residents move into temporary flats for months. ROCHADE works out who moves where and when, rebuilds the plan when a construction phase shifts, and says exactly what is missing when no plan fits.\n\nI built it with Francesco Rocca in 24 hours at ZentralHack 2026: an allocation solver, an iPhone app for residents and a website for the cooperative, all on one Supabase database. Residents sign in with an access code from a letter and see their move update live.',
    year: '2026',
    kind: 'web',
    platforms: ['iOS', 'Web'],
    stack: ['Expo', 'React Native', 'React 19', 'TypeScript', 'Supabase Realtime', 'Vite 8', 'Tailwind CSS 4'],
    status: 'Hackathon prototype',
    highlights: [
      'Built in 24 hours at ZentralHack 2026, EntrepreneurSkills Challenge, SDG 11',
      'Backtracking solver in pure TypeScript that gives a reason for every conflict',
      "Live sync: shift a phase on the web, the resident's phone updates about two seconds later",
      'Access codes instead of accounts, with an offline cache in the app',
    ],
    repoUrl: 'https://github.com/platret/ROCHADE',
    liveUrl: 'https://roschade.alexplatret.com',
    isPrivateRepo: false,
    icon: 'images/apps/rochade/icon.png',
    featured: 3,
    competition: 'zentralhack',
    screenshots: [
      { file: 'images/rochade/web.jpg', alt: 'ROCHADE website: “Sanieren, ohne jemanden rauszuwerfen” above a live plan of three houses', frame: 'browser' },
      { file: 'images/rochade/mein-umzug.jpg', alt: 'ROCHADE iPhone app: a resident’s move with status, dates and checklist', frame: 'phone', width: 603, height: 1311 },
      { file: 'images/rochade/siedlung.jpg', alt: 'ROCHADE iPhone app: the estate view with the renovation phases as a timeline', frame: 'phone', width: 603, height: 1311 },
      { file: 'images/apps/rochade/04-planner.jpg', alt: 'ROCHADE browser prototype: “Rochade planen” with three steps and the key figures of a fictional estate', frame: 'browser' },
    ],
  },

  // Tools

  {
    slug: 'switchboard',
    name: 'Switchboard',
    tagline: 'One place to run, watch and approve Claude agents, on Mac and iPhone.',
    description:
      'Switchboard is my control centre for Claude agents. A small host runs on my Mac with my own Claude Code login, and I give it project folders and agents with names and roles. Every command, edit and web request an agent wants to make waits for my answer, on the Mac or on the phone, and the first answer wins.\n\nI built the host, the web app and native apps for Mac and iPhone that all stay in sync. The Mac app installs from a disk image, brings its own host and walks you through setup on first launch. It is not notarized, so the first launch needs right-click, Open. The screenshots show demo projects and demo agents.',
    year: '2026',
    kind: 'tool',
    platforms: ['macOS', 'iPhone', 'Web'],
    stack: ['TypeScript', 'Node', 'Claude Agent SDK', 'SQLite', 'WebSocket', 'React', 'Tailwind', 'SwiftUI'],
    status: 'Mac app download and source on GitHub, v2.1.0',
    highlights: [
      'Approval gate: nothing runs, edits or goes online until I allow that exact action',
      'One board for every agent across all projects, with live status',
      'Web app, Mac app with a menu bar item and an iPhone app on one host',
      'Local first: binds to localhost and my Tailscale address only, token on every request',
    ],
    repoUrl: 'https://github.com/platret/switchboard',
    installUrl: 'https://github.com/platret/switchboard/releases/tag/v2.1.0',
    installLabel: 'Download DMG from GitHub Releases (Apple silicon, macOS 14+)',
    isPrivateRepo: false,
    icon: 'images/apps/switchboard/icon.png',
    featured: 1,
    screenshots: [
      {
        file: 'images/apps/switchboard/01-web-approval.jpg',
        alt: 'Switchboard web app: an agent named Maya waits for approval to change one line, with Deny and Allow buttons and a countdown',
        frame: 'desktop',
        width: 1600,
        height: 1077,
      },
      { file: 'images/apps/switchboard/02-web-overview-dark.jpg', alt: 'The board with nine agents in three projects, three of them working', frame: 'desktop', width: 1600, height: 1384 },
      { file: 'images/apps/switchboard/03-web-chat.jpg', alt: 'A finished chat with tool steps, markdown and two code blocks', frame: 'desktop', width: 1600, height: 1301 },
      { file: 'images/apps/switchboard/04-web-palette.jpg', alt: 'The command palette open over the board, listing agents with role and project', frame: 'desktop', width: 1600, height: 1046 },
      { file: 'images/apps/switchboard/05-web-light.jpg', alt: 'Light theme: an agent mid answer with the live activity line and a queued message', frame: 'desktop', width: 1600, height: 1150 },
      { file: 'images/apps/switchboard/06-ios-home.jpg', alt: 'Native iPhone app: home of a project with five agents and their status lamps', frame: 'phone', width: 782, height: 1700 },
      { file: 'images/apps/switchboard/07-ios-chat.jpg', alt: 'Native iPhone app: a chat with a tool step, markdown and code blocks', frame: 'phone', width: 782, height: 1700 },
      { file: 'images/apps/switchboard/08-ios-approvals.jpg', alt: 'Native iPhone app: the approvals tray asking to allow an edit', frame: 'phone', width: 782, height: 1700 },
    ],
  },
  {
    slug: 'deadline-forge',
    name: 'Deadline Forge',
    tagline: 'Timed, seeded practice briefs for ICTskills Skill 09, running locally.',
    description:
      'Deadline Forge is an unofficial practice tool I built for ICTskills Skill 09. It generates a seeded, reproducible brief with fixtures and executable checks, runs a clock in exam or practice mode, and keeps sessions, checklists and reflections in SQLite.\n\nIt runs locally on Node with a React frontend, needs no account or AI API, and does not grade code automatically: the score is self-assessed against the criteria.',
    year: '2026',
    kind: 'tool',
    platforms: ['Local web app', 'Node.js 24+'],
    stack: ['React 19', 'TypeScript', 'Vite', 'Node.js', 'SQLite (node:sqlite)', 'Vitest', 'JSZip'],
    status: 'Local app, v1.1.0',
    highlights: [
      'Six focuses and four difficulty tiers, from Foundation to a 420-minute Nationals lab',
      'The same seed and settings reproduce the same brief',
      'Downloadable kits with fixtures and tests that need only Node.js',
      '136 automated tests, run in CI on Node.js 24 and 25',
    ],
    repoUrl: 'https://github.com/platret/deadline-forge',
    installUrl: 'https://github.com/platret/deadline-forge/releases/latest',
    installLabel: 'Release zip on GitHub, runs on Node.js 24',
    isPrivateRepo: false,
    icon: 'images/apps/deadline-forge/icon.png',
    screenshots: [
      { file: 'images/apps/deadline-forge/01-challenge-generator.jpg', alt: 'Deadline Forge challenge generator: pick focus, difficulty, time limit and scenario', frame: 'browser', domain: '127.0.0.1:3001' },
      { file: 'images/apps/deadline-forge/02-running-session.jpg', alt: 'A running practice session with the countdown clock and the acceptance criteria checklist', frame: 'browser', domain: '127.0.0.1:3001' },
      { file: 'images/apps/deadline-forge/03-practice-kit.jpg', alt: 'Data and tests tab with the downloadable practice kit and a file preview', frame: 'browser', domain: '127.0.0.1:3001' },
      { file: 'images/apps/deadline-forge/04-competition-notes.jpg', alt: 'Competition notes page comparing the regional and national Skill 09 formats', frame: 'browser', domain: '127.0.0.1:3001' },
    ],
  },
  {
    slug: 'smartii',
    name: 'Smartii',
    tagline: 'A browser extension that puts an AI assistant bar at the bottom of any page.',
    description:
      'Smartii is a Chromium extension that opens a small assistant bar at the bottom of the page when I press Ctrl+Shift+S. I can type a question, or let it screenshot the visible tab and send it to the AI provider I picked.\n\nIt runs on my own API key with seven providers, the key stays in the browser sync storage, and requests go straight to the provider. It is plain JavaScript on Manifest V3 with no build step. It is not in the Chrome Web Store: the release zip is loaded as an unpacked extension.',
    year: '2026',
    kind: 'extension',
    platforms: ['Chrome', 'Edge', 'Brave', 'Arc'],
    stack: ['JavaScript', 'Chrome Extension Manifest V3', 'HTML', 'CSS'],
    status: 'Open source, v1.6.1',
    highlights: [
      'Seven providers with your own key: Gemini, Groq, OpenRouter, Hugging Face, Claude, ChatGPT, Perplexity',
      'Screenshots the visible tab and routes to a vision-capable model',
      'Keyboard-first: summon, solve the screen, or hide it with one shortcut',
      'Plain JavaScript, Manifest V3, no build step, MIT licensed',
    ],
    repoUrl: 'https://github.com/platret/Smartii',
    liveUrl: 'https://platret.github.io/Smartii/',
    installUrl: 'https://github.com/platret/Smartii/releases/latest',
    installLabel: 'Extension zip from GitHub Releases',
    isPrivateRepo: false,
    icon: 'images/apps/smartii/icon.png',
    screenshots: [
      { file: 'images/apps/smartii/02-settings-providers.jpg', alt: 'Smartii settings page: pick a provider and add an API key', frame: 'desktop', width: 1440, height: 900 },
    ],
  },
  {
    slug: 'daily-terminal',
    name: 'Daily Terminal',
    tagline: 'A local daily dashboard for Claude memory, Obsidian notes, Slack and Trello.',
    description:
      "Daily Terminal is a small web app that runs only on my Mac and gathers my day on one page. It shows the live memory stream from claude-mem with an activity heatmap and streak, today's Obsidian daily note with quick capture, and panels for Slack, Gmail, Google Calendar and Trello.\n\nThe server is a single Node file with no dependencies, bound to localhost, and it only writes to the vault when I explicitly ask it to. The screenshots come from a copy that runs on a filtered database and an empty demo vault.",
    year: '2026',
    kind: 'tool',
    platforms: ['Web (local)', 'macOS'],
    stack: ['Node.js', 'node:sqlite', 'JavaScript', 'HTML', 'CSS', 'Server-Sent Events'],
    status: 'Local tool',
    highlights: [
      'Zero-dependency Node server, no npm install',
      'Search across memory and vault with Cmd+K',
      'Capture to the daily note or inbox, plus a session digest',
      'Dark and light theme',
    ],
    isPrivateRepo: false,
    icon: 'images/apps/daily-terminal/icon.png',
    screenshots: [
      { file: 'images/apps/daily-terminal/03-search.jpg', alt: 'Search palette showing memory results for the query minesweeper', frame: 'browser', width: 1600, height: 1000, domain: 'localhost:37780' },
      { file: 'images/apps/daily-terminal/04-daily-note.jpg', alt: 'Daily note panel with a capture, the vault panel and the Slack and Trello panels in their not connected state', frame: 'browser', width: 1600, height: 1000, domain: 'localhost:37780' },
    ],
  },
]
