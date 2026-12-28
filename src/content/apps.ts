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
  /** One sentence of 40 to 85 characters under the frame: what the picture proves. All pictures of an app have one, or none. */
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
  /** The words on its button, two or three: 'Download DMG'. What it needs to run stands in `platforms`. */
  installLabel?: string
  /** The Homebrew command that installs it, on one line and word for word as the app's public README gives it
   *  (several lines joined with ' && '). A copy field on the app page from 1280 px. Needs installUrl. */
  installCommand?: string
  /** True when the code exists but is private. Shows 'Private repository' instead of a link. */
  isPrivateRepo: boolean
  /** Path under public/, e.g. 'images/apps/afterdrop/icon.png'. Leave out for the lettered plate. */
  icon?: string
  /** The same drawing 512 px wide, with the same margin as `icon`: for the places that draw it large. Never scaled up from the small one. */
  iconLarge?: string
  /** True when the icon file has the clear margin of a Mac icon around its shape: the shape is 206 px of a
   *  256 px file, or the same share of a smaller one. The site then fills the tile with the shape. */
  iconMargin?: boolean
  /** Any number, including none. Order is display order: first the app doing its job, then the next most telling
   *  screen, then setup and extras. Pictures of the app's website come after those of the app. */
  screenshots: AppShot[]
  /** The app's big card on the Apps page, and its colour wherever its screens are shown. */
  card: AppCardLook

  /** One or two characters for the lettered plate. Defaults to the first character of name. */
  monogram?: string
  /** Keeps the app in the list beside the film on the home page. A number from 1 to 8, none twice; the order is SHOWCASE. */
  featured?: number
  /** Id of an entry in competitions.ts when the app was built for one. */
  competition?: string
  /** Two short paragraphs under the description: what I built and one decision I stand by. `code` is an optional
   *  link under them to the file or folder in the app's public repository (its repoUrl) that shows the decision. */
  story?: { built: string; choice: string; code?: { label: string; url: string } }
  /** A film with sound, played with controls above the screenshots (and on the home page when the
   *  app is the SPOTLIGHT). An H.264 + AAC MP4 under public/, its poster and its pixel size.
   *  ffmpeg -i in.mp4 -vf scale=1280:-2 -c:v libx264 -crf 27 -c:a aac -b:a 96k -movflags +faststart out.mp4 */
  film?: AppFilm
  /** Pages of the app's own site that answer a question of their own: how to start, what changed, a demo.
   *  `label` is the link after 'Read', beside the buttons; `value` says it in more words. Two at most, so the links stay on one line.
   *  `demo` marks the app itself running in the browser: it is then a button and says its `value`, on a phone before the website. */
  pages?: { label: string; value: string; url: string; demo?: boolean }[]
  /** Other places the app is listed, such as app directories. Named after 'Listed on', beside the buttons. */
  listings?: { label: string; url: string }[]
  /** The project this one started from as a fork. Always named beside the buttons, so the credit is never missed. */
  basedOn?: { label: string; url: string }
  /** Tabbit only: the sentences of "Try Tabbit" on its page, two to four. A visitor finishes each one with
   *  Tab. Short ones: two lines of large type on a desktop. The last one closes the row. */
  tryLines?: TryLine[]
}

/** What AppStage needs to show screens: an app has it, and so does the hackathon project (hackathon.ts). */
export type Staged = Pick<App, 'card' | 'screenshots'>

/** A half-written sentence, with the space after it, and the grey words that finish it. */
export type TryLine = { typed: string; ghost: string }

export type AppCardLook = {
  /** The ground, taken from the app's own palette: a hex colour its screenshots stand out on. */
  tint: string
  /** True when the ground is dark and needs white text. Text must reach 4.5:1 on it. */
  light?: boolean
  /** `file` of the screenshot to show. Defaults to the first wide one, then to the phones. */
  cover?: string
  /** `file` of the wide screenshot for the phone's cards and the share card, where only a picture with large type
   *  can be read. Defaults to the first wide one. */
  small?: string
}

export type AppFilm = {
  file: string
  poster: string
  /** What the film shows, in one sentence, for people who cannot see it. */
  alt: string
  width: number
  height: number
  /** Running time as written: '0:35'. */
  length: string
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

/** The app whose film opens the apps part of the home page. It needs a film. */
export const SPOTLIGHT: string = 'backstage'

/** Order of the dock and the cards on the Apps page, best first. Cards alternate wide, narrow, narrow, wide:
 *  apps with a wide screenshot look best in places 1, 4 and 5. An app left out goes to the end. */
export const SHOWCASE: readonly string[] = ['backstage', 'tabbit', 'lernspur', 'runespike', 'switchboard', 'sponsuno']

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
      'An apprenticeship is full of small things worth remembering. Lernspur is a native iPhone app that gives them a home: save a note, photo or voice memo first, and sort it into modules and competences later. From those entries come weekly goals, reviews and learning reports structured after IPERKA, with PDF export.\n\nThe app is not on the App Store yet. The preview website shows the real screens with example content, and a demo of it runs right in the browser. Both are in German.',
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
    pages: [{ label: 'Try it', value: 'Demo in the browser, in German', url: 'https://lernspur.alexplatret.com/walkthrough', demo: true }],
    isPrivateRepo: false,
    icon: 'images/apps/lernspur/icon.png',
    iconLarge: 'images/apps/lernspur/icon-512.png',
    card: { tint: '#2f5743', light: true },
    featured: 2,
    story: {
      built: 'A native SwiftUI app for capturing notes, revisiting learning and writing structured reports, with PDF export.',
      choice: 'Save first, organise later. The journal lives locally in SQLite, so capturing a thought does not depend on a server.',
    },
    screenshots: [
      {
        file: 'images/apps/lernspur/01-capture.png',
        alt: 'Lernspur capture screen, “Was bleibt von heute?”: a note about a first API endpoint, with photo and voice memo below it and a button to save the moment',
        frame: 'phone',
        width: 930,
        height: 2022,
        caption: 'Save a thought, photo or voice memo. Organise it later.',
      },
      {
        file: 'images/apps/lernspur/03-journal.png',
        alt: 'Lernspur journal, “Eine Spur nach der anderen.”: notes listed by day, each with tags for its project and competence',
        frame: 'phone',
        width: 930,
        height: 2022,
        caption: 'The journal: every note by day, with the project it belongs to.',
      },
      {
        file: 'images/apps/lernspur/04-goals.jpg',
        alt: 'Lernspur weekly goals screen: one goal at two of three steps, and one finished',
        frame: 'phone',
        width: 930,
        height: 2022,
        caption: 'Weekly goals, one step after the other.',
      },
      {
        file: 'images/apps/lernspur/05-report.png',
        alt: 'Lernspur report screen, “Deine Erfahrung. Deine Worte.”: all six sections filled in, with title, author, dates and four chosen notes',
        frame: 'phone',
        width: 930,
        height: 2022,
        caption: 'A learning report after IPERKA, written from the notes and ready to export as PDF.',
      },
      {
        file: 'images/apps/lernspur/02-cards.png',
        alt: 'Lernspur practice card asking what makes a good unit test, with the answer below and two buttons: practise again, or known',
        frame: 'phone',
        width: 930,
        height: 2022,
        caption: 'Practice cards, part of an optional Plus subscription that is not on sale yet.',
      },
    ],
  },

  // Web

  {
    slug: 'sponsuno',
    name: 'Sponsuno',
    tagline: 'Matching athletes and clubs with sponsors from their own region.',
    description:
      'Sponsuno is the startup I am building with a team of four in the Youngpreneurs Zurich programme. The planned platform pairs athletes, sport clubs and culture clubs with sponsors from their region, starting in German-speaking Switzerland.\n\nThe product itself is not live yet; the start is planned for the first quarter of 2027. What is public so far is the website. It asks who you are, then shows how it works, what it will cost, the team and the questions people ask, and ends in a waitlist.',
    year: '2026',
    kind: 'web',
    platforms: ['Web'],
    stack: ['React 19', 'TypeScript', 'Vite 8', 'Motion', 'Cloudflare Workers', 'Durable Objects', 'Playwright'],
    status: 'Pre-launch, live site',
    highlights: [
      'An opening question about your role, then one page for companies and one for athletes and clubs, each in its own words',
      'New look «Kohle»: charcoal, warm white and start orange, Unbounded and DM Sans, and the loop in the logo as the one loud part',
      'A price page whose example list switches between free and paid matches without any JavaScript',
      'Waitlist with double opt-in on a Cloudflare Worker, rate-limited by a Durable Object, deployed on every push to main',
    ],
    repoUrl: 'https://github.com/platret/sponsuno',
    liveUrl: 'https://sponsuno.ch',
    isPrivateRepo: false,
    icon: 'images/apps/sponsuno/icon.png',
    iconLarge: 'images/apps/sponsuno/icon-512.png',
    card: { tint: '#18161b', light: true },
    featured: 4,
    story: {
      built: 'The whole public side: sponsuno.ch with its design system, logo and drawings, the waitlist backend and the deploy pipeline on Cloudflare.',
      choice: 'Ask first. A company and an athlete need different answers, so the page opens with one question and then only shows what fits. The design stays calm around it.',
    },
    screenshots: [
      {
        file: 'images/apps/sponsuno/01-home.jpg',
        alt: 'Sponsuno opening on warm white: “Gemeinsam Siege feiern.” with an orange stroke under “Siege”, four tilted photos of sport and music around it, and three buttons that ask for your role',
        frame: 'browser',
        caption: 'The opening asks one thing: are you a company, an athlete or a club?',
      },
      {
        file: 'images/apps/sponsuno/02-was-passt.jpg',
        alt: '“Was passt zu Ihrer Firma?”: three cards, each with a small charcoal example screen for region, kind of support and shared goals',
        frame: 'browser',
        caption: 'Three questions that help a company choose, each with a small example screen.',
      },
      {
        file: 'images/apps/sponsuno/03-so-funktioniert.jpg',
        alt: '“So funktioniert Sponsuno.”: a drawing of one orange card connected to three boxes, next to four steps that open one at a time',
        frame: 'browser',
        caption: 'How it works in four steps, one open at a time, each with its own drawing.',
      },
      {
        file: 'images/apps/sponsuno/04-preise.jpg',
        alt: 'Sponsuno price page: the monthly plans for companies and for athletes in a table with large numbers',
        frame: 'browser',
        caption: 'The planned prices, in the open before the start.',
      },
      {
        file: 'images/apps/sponsuno/05-warteliste.jpg',
        alt: 'Sponsuno waitlist on a charcoal panel with an orange glow at its foot: “Von Anfang an dabei.”, a role picker and an email field with an orange button',
        frame: 'browser',
        caption: 'The waitlist: pick a role, leave an address, confirm by email.',
      },
      {
        file: 'images/apps/sponsuno/06-404.jpg',
        alt: 'Sponsuno 404 page on charcoal: “4 centre circle 4”, a ball rolled out of play, a linesman’s flag and the title “Abseits.”',
        frame: 'browser',
        caption: 'The 404 page is offside: the ball rolled out and the flag is up.',
      },
    ],
  },

  // Desktop

  {
    slug: 'backstage',
    name: 'Backstage',
    tagline: 'A hidden second user on your Mac, so your AI agent stops using yours.',
    description:
      'An AI agent that tests an app has to open it, click and type, and normally it does that on the screen I am working on. Backstage gives it a second macOS account that stays signed in behind mine, with its own desktop, pointer and keyboard. I ask, the agent works back there, and I get the answer with screenshots while I keep typing.\n\nBackstage is my fork of Atlas, an open-source project by InsaneArts, who had the idea and built the original. I kept the idea and worked on what happens when things go wrong: crashes, stopped agents, leftover files and secrets. It also got a new setup, a check for updates, and its own look.\n\nIt works with Claude Code, Codex, Grok Build, opencode and Pi, or any agent that can run a command. It prevents accidents, but it is not a sandbox against an agent that breaks the rules on purpose.',
    year: '2026',
    kind: 'mac',
    platforms: ['macOS 14+'],
    stack: ['Rust', 'Swift', 'SwiftUI', 'JavaScript', 'MCP', 'Homebrew'],
    status: 'Out now, v0.3.1, free and open source',
    highlights: [
      'The agent opens apps, clicks and types on its own desktop, never on mine',
      'Watch it live from the menu bar, stop every agent with one click, or take control',
      'The second account starts empty: no files, no sign-ins, and known secrets are never copied in',
      'After a crash or a killed agent it cleans up and the next one can go on',
      'MIT licensed, notarized, and it tells you when there is an update',
    ],
    repoUrl: 'https://github.com/platret/backstage',
    liveUrl: 'https://backstage.alexplatret.com',
    pages: [
      { label: 'Guides', value: 'Setup, use and commands', url: 'https://backstage.alexplatret.com/guides/' },
      { label: 'Changelog', value: 'What’s new', url: 'https://backstage.alexplatret.com/changelog/' },
    ],
    installUrl: 'https://github.com/platret/backstage/releases/latest',
    installLabel: 'Download DMG',
    installCommand: 'brew trust platret/tap && brew install --cask platret/tap/backstage',
    isPrivateRepo: false,
    icon: 'images/apps/backstage/icon.png',
    iconLarge: 'images/apps/backstage/icon-tile-512.png',
    card: { tint: '#3b0b16', light: true, cover: 'images/apps/backstage/02-stage.jpg', small: 'images/apps/backstage/01-hero.jpg' },
    film: {
      file: 'images/apps/backstage/launch.mp4',
      poster: 'images/apps/backstage/launch-poster.jpg',
      alt: 'The Backstage launch film: an agent and a writer fight over one Mac, then the desktop opens like a curtain and the agent gets its own. It tests a cinema booking app there and fixes a planted bug while the writer keeps typing.',
      width: 1280,
      height: 720,
      length: '0:29',
    },
    basedOn: { label: 'Atlas by InsaneArts', url: 'https://github.com/InsaneArts/atlas' },
    featured: 1,
    story: {
      built: 'The part after something goes wrong: a killed agent no longer blocks the next one, services start again by themselves, and Stop holds until I press Resume. Also the new setup, the icon and the disk image.',
      choice: 'No switch for secrets. In Atlas a setting allowed copying sign-ins into the second account. I took it out: what Backstage recognises as a secret is refused, every time.',
      code: { label: 'Changes since Atlas', url: 'https://github.com/platret/backstage/blob/main/CHANGELOG.md#020---2026-12-20' },
    },
    screenshots: [
      {
        file: 'images/apps/backstage/04-control.jpg',
        alt: 'The menu bar panel three times, each with a live picture of the hidden desktop, where a sauna booking app is being tested. Working: Claude Code acting, Codex waiting and Grok Build idle. Stopped: a Resume button. You have control: the agent waits, and a Give Back button',
        frame: 'none',
        width: 1600,
        height: 1000,
        caption: 'The app’s menu bar panel: an agent at work, stopped by me, and with me in control.',
      },
      {
        file: 'images/apps/backstage/02-stage.jpg',
        alt: '“That’s where your agent works.” above a MacBook whose desktop is drawn aside like a curtain. Behind it a pointer labelled “Your agent” is about to press Book in a sauna booking app',
        frame: 'browser',
        caption: 'Behind my desktop, the agent clicks through the app it just built.',
      },
      {
        file: 'images/apps/backstage/06-try.jpg',
        alt: 'Watch, Stop and Take control as three buttons above a MacBook. On its screen the agent answers in a chat, “Booking works. One bug: the price stays at €36 for four guests.”, and the open panel shows the hidden desktop',
        frame: 'browser',
        caption: 'The website has a Mac to try it on: watch the agent, stop it, or take over.',
      },
      {
        file: 'images/apps/backstage/03-setup.jpg',
        alt: '“Set it up once. Then just ask.” with the first four of six steps, beside the setup window that explains how to log in to the second account',
        frame: 'browser',
        caption: 'Setup creates the second account and checks each step.',
      },
      {
        file: 'images/apps/backstage/01-hero.jpg',
        alt: 'Backstage website between two red velvet curtains: “A hidden second user on your Mac, for AI.” with a Download for Mac button, a link to the film, and a MacBook where a speech is being written',
        frame: 'browser',
        caption: 'The whole idea in one line, on a stage.',
      },
      {
        file: 'images/apps/backstage/05-private.jpg',
        alt: '“The second user starts empty.” and a list of what Backstage refuses to copy in: keychains, browser profiles, SSH keys and .env files',
        frame: 'browser',
        caption: 'What never goes backstage.',
      },
    ],
  },
  {
    slug: 'tabbit',
    name: 'Tabbit',
    tagline: 'Free AI autocomplete for every app on your Mac. Press Tab, it stays local.',
    description:
      'Tabbit is autocomplete for the whole Mac. While I write, the next words appear in grey right at the cursor: in Mail, Slack, Notes, Messages, the browser, anywhere with a text field. Tab takes one word, the backtick takes the whole suggestion, and if I keep typing it simply steps aside. It also fixes typos in place, rewrites or translates a selected sentence, and learns the phrases I write again and again.\n\nThe apps that do this mostly cost a monthly fee and send what you type to a cloud model. Tabbit is the free alternative: MIT open source, no account, no word limit, and the model runs on the Mac itself, so nothing typed ever leaves it. It is a native Swift and SwiftUI menu bar app, signed and notarized, and it updates itself.\n\nIt launched on Product Hunt on 15 December 2026. Since the first version it suggests in German, French, Italian and Spanish too, takes a writing style per app, works with models from Ollama and LM Studio, and keeps the rewrites I use most as my own presets.',
    year: '2026',
    kind: 'mac',
    platforms: ['macOS 14+', 'Apple silicon'],
    stack: ['Swift', 'SwiftUI', 'AppKit', 'Accessibility API', 'llama.cpp', 'Foundation Models', 'App Intents', 'React', 'Vite'],
    status: 'Out now, v0.5.0, free and open source',
    highlights: [
      'Grey suggestions at the cursor in every app: Tab takes a word, backtick takes it all',
      'Typo fixes in place, and Option-backtick rewrites a selection in another tone or with your own preset, or translates it',
      'Runs on the Mac: models through llama.cpp, Ollama, LM Studio or Apple Intelligence',
      'Free and MIT licensed: no subscription, no account, no telemetry, passwords always skipped',
      'Native Swift and SwiftUI with more than 700 unit tests',
    ],
    repoUrl: 'https://github.com/platret/tabbit',
    liveUrl: 'https://tabbit.alexplatret.com',
    pages: [
      { label: 'Guide', value: 'Getting started', url: 'https://tabbit.alexplatret.com/start/' },
      { label: 'Changelog', value: 'What’s new', url: 'https://tabbit.alexplatret.com/changelog/' },
    ],
    installUrl: 'https://github.com/platret/tabbit/releases/latest',
    installLabel: 'Download DMG',
    installCommand: 'brew tap platret/tap && brew trust platret/tap && brew install --cask tabbit',
    isPrivateRepo: false,
    icon: 'images/apps/tabbit/icon.png',
    iconLarge: 'images/apps/tabbit/icon-512.png',
    iconMargin: true,
    card: { tint: '#f7cba6', cover: 'images/apps/tabbit/02-demo.jpg' },
    film: {
      file: 'images/apps/tabbit/launch.mp4',
      poster: 'images/apps/tabbit/launch-poster.jpg',
      alt: 'The Tabbit launch film: typing the same words all day, then Tabbit suggesting the next words in grey in a mail draft, Tab accepting them, and the line that the AI runs on your Mac. Free, open source, no account.',
      width: 1280,
      height: 720,
      length: '0:35',
    },
    listings: [
      { label: 'Product Hunt', url: 'https://www.producthunt.com/products/tabbit-3' },
      { label: 'MacBase', url: 'https://macbase.app/apps/tabbit' },
    ],
    tryLines: [
      { typed: 'If you have any questions, please ', ghost: 'let me know.' },
      { typed: 'Thanks for the notes, the new draft ', ghost: 'comes tonight.' },
      { typed: 'Running ten minutes late, please ', ghost: 'start without me.' },
      { typed: 'Tabbit does this in every app ', ghost: 'on your Mac.' },
    ],
    featured: 3,
    story: {
      built: 'The whole app: the event tap and Accessibility layer that find the cursor in any app, the overlay that draws the ghost text, the local inference engine, onboarding and settings in SwiftUI, and the website.',
      choice: 'Local or nothing. Autocomplete reads every word you type, so the model runs on the Mac and the app only goes online to download it. That is also what lets it be free.',
      code: { label: 'Read the engine', url: 'https://github.com/platret/tabbit/blob/main/Tabbit/Engine/CompletionEngine.swift' },
    },
    screenshots: [
      {
        file: 'images/apps/tabbit/01-suggestion.jpg',
        alt: 'A reply being written in a Mac window: after “If you have any questions, please” Tabbit suggests “let me know.” in grey at the cursor, with a Tab key beside it and the orange bunny at the start of the line',
        frame: 'none',
        width: 1340,
        height: 838,
        caption: 'The app at work: the grey words are its guess, and Tab takes them.',
      },
      {
        file: 'images/apps/tabbit/03-rewrite.jpg',
        alt: 'Tabbit’s rewrite panel under a selected casual message, with tones from Professional to Simplify, and the message rewritten as a polite professional one',
        frame: 'none',
        width: 1600,
        height: 1000,
        caption: 'Select text, press Option-backtick, pick a tone. The same local model rewrites it.',
      },
      {
        file: 'images/apps/tabbit/04-translate.jpg',
        alt: 'The same panel with Translate open: German, French, Italian and Spanish to choose from, and an English sentence translated into German',
        frame: 'none',
        width: 1600,
        height: 1000,
        caption: 'Or translate it. This runs on the Mac too.',
      },
      {
        file: 'images/apps/tabbit/05-style.jpg',
        alt: 'Tabbit’s settings on the Style page: Discord, Messages and WhatsApp set to Casual, Mail and Outlook to Professional, Teams and Slack to Short',
        frame: 'none',
        width: 1600,
        height: 1000,
        caption: 'Each app gets its own style: short in Slack, polite in Mail.',
      },
      {
        file: 'images/apps/tabbit/02-demo.jpg',
        video: 'images/apps/tabbit/02-demo.mp4',
        alt: 'The Tabbit website: “AI autocomplete for your whole Mac.” above a mail draft being typed. The next words stand in grey after the cursor, with the orange bunny in front of them',
        frame: 'browser',
        caption: 'The website. On tabbit.alexplatret.com you can click into the mail and press Tab yourself.',
      },
    ],
  },
  {
    slug: 'runespike',
    name: 'Runespike',
    tagline: 'A free League of Legends overlay that tells you what to buy next, and why.',
    description:
      'In League of Legends you have a few seconds in the shop and ten builds to think about. Runespike reads the scoreboard and lists the next buys for the gold you have, each with a short reason such as “65% AP, Syndra is 7/1”. When an enemy gets ahead or buys something new, the list changes. It sits small in a corner of the game, and holding Tab opens the full view.\n\nRunespike is based on NexisOverlay, an open-source overlay by exodux-dev: the Windows app and its first item advice come from there. I built the part that reads the enemy team, the step by step buys, the counters in champ select, the cards for all ten players and the voice, and gave it a new look.\n\nIt never reads the game’s memory and never presses a key in game. League has to run in Borderless, the download is not code-signed, so Windows warns once, and Riot Games has not reviewed or endorsed it.',
    year: '2026',
    kind: 'desktop',
    platforms: ['Windows 10 and 11'],
    stack: ['Rust', 'Tauri', 'React', 'TypeScript', 'Vite'],
    status: 'Out now, v2.3.1, free and open source',
    highlights: [
      'The next buys in order, matched to your gold, each with its reason',
      'The list changes when an enemy gets fed or buys a new item',
      'Three counters for every enemy pick while you are still in champ select',
      'All ten players on one screen: rank, main champions, recent form and who queued together',
      'Timers for dragons, Baron and inhibitors, and a voice that calls them out if you want it',
    ],
    repoUrl: 'https://github.com/platret/Runespike',
    liveUrl: 'https://runespike.alexplatret.com',
    installUrl: 'https://github.com/platret/Runespike/releases/latest',
    installLabel: 'Download for Windows',
    isPrivateRepo: false,
    icon: 'images/apps/runespike/icon.png',
    iconLarge: 'images/apps/runespike/icon-512.png',
    card: { tint: '#0aa6a3', cover: 'images/apps/runespike/01-match.jpg', small: 'images/apps/runespike/05-website.jpg' },
    basedOn: { label: 'NexisOverlay by exodux-dev', url: 'https://github.com/exodux-dev/NexisOverlay' },
    featured: 6,
    story: {
      built: 'The advice on top of NexisOverlay: scoring how dangerous each enemy is right now, turning that into a list of buys you can afford, the counters, the player cards and the voice. Also the new design, the icon and the website.',
      choice: 'Every item says why. A list without reasons is one more thing to doubt in the middle of a fight, so an item that helps against someone names that enemy and their score.',
      code: { label: 'How it reads the enemies', url: 'https://github.com/platret/Runespike/blob/main/src/engine/enemyRead.ts' },
    },
    screenshots: [
      {
        file: 'images/apps/runespike/01-match.jpg',
        alt: 'Runespike’s match window for a sample game on Vayne. Buy next lists Hearthbound Axe, Dagger and Terminus, then Wit’s End because Syndra is 7/1. Beside it a table compares the player with Jinx, and a chart below shows the gold lead',
        frame: 'none',
        width: 1600,
        height: 1110,
        caption: 'What to buy next and why, beside how the lane is going. A sample game.',
      },
      {
        file: 'images/apps/runespike/02-players.jpg',
        alt: 'All ten players of the sample game as cards, five per team, with rank, recent wins, main champions and tags such as Dies a lot, Hot streak and Duo',
        frame: 'none',
        width: 1600,
        height: 1170,
        caption: 'All ten players with rank, form and habits. Names and numbers are made up.',
      },
      {
        file: 'images/apps/runespike/03-champ-select.jpg',
        alt: 'Champ select with the player’s team on top and four enemy picks below: Vi, Syndra, Jinx and Nautilus, each with the three champions that beat it most often and the win rates',
        frame: 'none',
        width: 1600,
        height: 1110,
        caption: 'Champ select: three counters for every enemy pick. The win rates are samples.',
      },
      {
        file: 'images/apps/runespike/04-overlay.jpg',
        alt: 'The Overlay page of the app: a drawn preview of the game with the small list of items at the bottom, and settings for size, corner and background',
        frame: 'none',
        width: 1600,
        height: 1030,
        caption: 'The overlay is small and goes in any corner, at any strength.',
      },
      {
        file: 'images/apps/runespike/05-website.jpg',
        alt: 'The top of the Runespike website on a pale grey ground: Know what to buy next, a button to download the app for Windows, and a large mark: a brushed gold square split in two around a cut teal crystal, throwing teal light on the floor',
        frame: 'browser',
        caption: 'The website. The mark is a 3D model, rendered in Blender. It turns as you scroll and spins when you click it.',
      },
      {
        file: 'images/apps/runespike/06-demo.jpg',
        alt: 'The demo on the website says Talon is ahead, and below it in very large letters: Guardian Angel. It helps against Talon, 9/1. Five enemy portraits wait to be tapped',
        frame: 'browser',
        caption: 'The app’s own item code runs on the website: tap the enemy who is ahead, see what to buy.',
      },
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
    platforms: ['macOS 14+ (Apple silicon)', 'iPhone', 'Web'],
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
    installLabel: 'Download DMG',
    isPrivateRepo: false,
    icon: 'images/apps/switchboard/icon.png',
    iconLarge: 'images/apps/switchboard/icon-512.png',
    card: { tint: '#98a6ff' },
    featured: 5,
    story: {
      built: 'The host in Node and TypeScript, the web app, and one SwiftUI codebase for the Mac and the iPhone app. Each of them keeps in step with the host over one WebSocket.',
      choice: 'No answer means no. A request nobody answers within ten minutes is denied, and the agent is told why. I can make that limit shorter, but not longer.',
      code: { label: 'Read the approval gate', url: 'https://github.com/platret/switchboard/blob/main/host/src/agents/approvals.ts' },
    },
    screenshots: [
      {
        file: 'images/apps/switchboard/01-web-approval.jpg',
        alt: 'Switchboard web app: an agent named Maya waits for approval to change one line, with Deny and Allow buttons and a countdown',
        frame: 'desktop',
        width: 1600,
        height: 1077,
        caption: 'An agent wants to change one line. The edit waits for Deny or Allow.',
      },
      {
        file: 'images/apps/switchboard/02-web-overview-dark.jpg',
        alt: 'The board with nine agents in three projects, three of them working',
        frame: 'desktop',
        width: 1600,
        height: 1384,
        caption: 'The board: nine agents in three projects, three of them working.',
      },
      {
        file: 'images/apps/switchboard/03-web-chat.jpg',
        alt: 'A finished chat with tool steps, markdown and two code blocks',
        frame: 'desktop',
        width: 1600,
        height: 1301,
        caption: 'A finished chat, with the agent’s steps and its code.',
      },
      {
        file: 'images/apps/switchboard/04-web-palette.jpg',
        alt: 'The command palette open over the board, listing agents with role and project',
        frame: 'desktop',
        width: 1600,
        height: 1046,
        caption: 'The command palette lists the agents, each with its role and project.',
      },
      {
        file: 'images/apps/switchboard/05-web-light.jpg',
        alt: 'Light theme: an agent mid answer with the live activity line and a queued message',
        frame: 'desktop',
        width: 1600,
        height: 1150,
        caption: 'The light theme: an agent is still writing, and a message waits its turn.',
      },
      {
        file: 'images/apps/switchboard/06-ios-home.jpg',
        alt: 'Native iPhone app: home of a project with five agents and their status lamps',
        frame: 'phone',
        width: 782,
        height: 1700,
        caption: 'The iPhone app: one project and its five agents.',
      },
      {
        file: 'images/apps/switchboard/07-ios-chat.jpg',
        alt: 'Native iPhone app: a chat with a tool step, markdown and code blocks',
        frame: 'phone',
        width: 782,
        height: 1700,
        caption: 'A chat on the iPhone: the agent ran the tests and says what failed.',
      },
      {
        file: 'images/apps/switchboard/08-ios-approvals.jpg',
        alt: 'Native iPhone app: the approvals tray asking to allow an edit',
        frame: 'phone',
        width: 782,
        height: 1700,
        caption: 'On the iPhone, too, an edit waits for Deny or Allow.',
      },
    ],
  },
]
