// Pure data: no imports from the bundler, the DOM or React.
// The press kit (/press): what a writer may copy and download for each app. Name, line, status, platforms, links
// and captions are not repeated here, they come from apps.ts. `npm run check` counts the words, looks for the files
// and stops the build when a text here names a figure that the app's own entry in apps.ts does not.

import type { App, AppShot } from './apps.ts'
import { ogSitePath } from './og.ts'
import { site } from './site.ts'

export type PressKit = {
  /** About 50 words (40 to 60). Only facts the app's page states, written about Alex and not as him, so it can be pasted. */
  short: string
  /** About 120 words (105 to 135), by the same rule. */
  long: string
  /** What apps.ts says about the price. Leave it out when it says nothing, and when the status already says "free". */
  price?: string
  /** The icon to download, largest first: PNG files under public/, never scaled up. Defaults to the icon the site shows. */
  icons?: string[]
  /** `file` of three to five of the app's screenshots. Defaults to its first five. */
  shots?: string[]
  /** A caption for the kit alone, by `file`: for a screenshot whose caption on the app's page speaks as me, or that has none there.
   *  Only what differs: every other one comes from apps.ts. The kit draws no browser frame, so a picture of the app's website has to say so here. */
  captions?: Record<string, string>
  /** What a writer has to know before showing the film, such as what in it is staged. In the words of the app's own site. */
  filmNote?: string
}

export const MAX_KIT_SHOTS = 5

export const press: Record<string, PressKit> = {
  backstage: {
    short:
      'Backstage is a free, open source Mac app that gives an AI agent a second macOS account. It stays signed in behind yours, with its own desktop, pointer and keyboard. The agent works back there and you get the answer with screenshots while you keep typing. Backstage is a fork of Atlas by InsaneArts.',
    long: 'An AI agent that tests an app has to open it, click and type, and normally it does that on the screen you are working on. Backstage gives it a second macOS account that stays signed in behind yours, with its own desktop, pointer and keyboard. You can watch it live from the menu bar, stop every agent with one click, or take control. The second account starts empty: no files, no sign-ins. It works with Claude Code, Codex, Grok Build, opencode and Pi, or any agent that can run a command. It prevents accidents, but it is not a sandbox against an agent that breaks the rules on purpose. Backstage is Alex’s fork of Atlas, an open-source project by InsaneArts, who had the idea and built the original.',
    icons: ['images/apps/backstage/icon-1024.png', 'images/apps/backstage/icon-512.png'],
    captions: {
      'images/apps/backstage/02-stage.jpg': 'The website: behind the desktop you work on, the agent clicks through the app it just built.',
      'images/apps/backstage/03-setup.jpg': 'The website: setup creates the second account and checks each step.',
      'images/apps/backstage/01-hero.jpg': 'The website: the whole idea in one line, on a stage.',
      'images/apps/backstage/04-control.jpg': 'The menu bar panel: an agent at work, stopped, and with the user in control.',
    },
    // Word for word from the film section of backstage.alexplatret.com.
    filmNote: 'This is real Claude Code on a demo app. The bug was planted, the run is sped up and shortened, and the pointers are drawn on top.',
  },
  tabbit: {
    short:
      'Tabbit is free AI autocomplete for nearly every app on your Mac. While you write, the next words appear in grey right at the cursor, and Tab takes them word by word. The model runs on the Mac itself, so nothing typed ever leaves it. Tabbit is open source and needs no account.',
    long: 'Tabbit is autocomplete for the whole Mac. While you write, the next words appear in grey right at the cursor: in Mail, Slack, Notes, Messages, the browser, nearly anywhere you type. Tab takes one word, the backtick takes the whole suggestion, and if you keep typing it steps aside. It also fixes typos in place, rewrites or translates a selected sentence, and learns the phrases you write again and again. The apps that do this mostly cost a monthly fee and send what you type to a cloud model. Tabbit is free and MIT open source, with no account and no word limit, and the model runs on the Mac itself, so nothing typed ever leaves it. It launched on Product Hunt on 15 December 2026.',
    icons: ['images/apps/tabbit/icon-1024.png', 'images/apps/tabbit/icon-512.png'],
  },
  runespike: {
    short:
      'Runespike is a free, open source overlay for League of Legends on Windows. It reads the scoreboard and lists the next buys for the gold you have, each with a short reason. When an enemy gets ahead, the list changes. Runespike is based on NexisOverlay by exodux-dev and is not endorsed by Riot Games.',
    long: 'In League of Legends you have a few seconds in the shop and ten builds to think about. Runespike reads the scoreboard and lists the next buys for the gold you have, each with a short reason. When an enemy gets ahead or buys something new, the list changes. In champ select it shows three counters for every enemy pick, and one screen has the rank, main champions and recent form of all ten players. It never reads the game’s memory and never presses a key in game. Runespike is based on NexisOverlay, an open-source overlay by exodux-dev. Alex built the part that reads the enemy team, the step by step buys, the counters and the voice. Riot Games has not reviewed or endorsed it.',
    icons: ['images/apps/runespike/icon-1024.png', 'images/apps/runespike/icon-512.png'],
    shots: [
      'images/apps/runespike/01-match.jpg',
      'images/apps/runespike/02-players.jpg',
      'images/apps/runespike/03-champ-select.jpg',
      'images/apps/runespike/04-overlay.jpg',
      'images/apps/runespike/06-demo.jpg',
    ],
    captions: {
      'images/apps/runespike/06-demo.jpg': 'The website: the app’s own item code reacts when you feed an enemy.',
    },
  },
  lernspur: {
    short:
      'Lernspur is a learning journal for apprentices, a native iPhone app. Save a note, photo or voice memo first and sort it into modules and competences later. The entries become weekly goals, reviews and learning reports with PDF export. It is not on the App Store yet; a preview website shows the real screens.',
    long: 'An apprenticeship is full of small things worth remembering. Lernspur is a native iPhone app that gives them a home: save a note, photo or voice memo first, and sort it into modules and competences later. From those entries come weekly goals, reviews and learning reports structured after IPERKA, with PDF export. The journal is stored locally on the iPhone, so capturing a thought does not depend on a server. There is no account, no tracking and no cloud sync. Practice cards are part of an optional Plus subscription that is not on sale yet. Alex built the app in SwiftUI. It is not on the App Store yet; the preview website shows the real screens with example content.',
    price: 'Optional Plus subscription, not on sale yet',
    icons: ['images/apps/lernspur/icon-1024.png', 'images/apps/lernspur/icon-512.png'],
  },
  switchboard: {
    short:
      'Switchboard is one place to run, watch and approve Claude agents, on Mac and iPhone. Every command, edit and web request an agent wants to make waits for your answer, on the Mac or on the phone, and the first answer wins. The Mac app and the source are on GitHub.',
    long: 'Switchboard is a control centre for Claude agents. A small host runs on your Mac with your own Claude Code login, and you give it project folders and agents with names and roles. Every command, edit and web request an agent wants to make waits for your answer, on the Mac or on the phone, and the first answer wins. A request nobody answers within ten minutes is denied, and the agent is told why. Alex built the host, the web app and native apps for Mac and iPhone that all stay in sync. The Mac app installs from a disk image, brings its own host and walks you through setup on first launch. It is not notarized, so the first launch needs right-click, Open.',
    shots: [
      'images/apps/switchboard/01-web-approval.jpg',
      'images/apps/switchboard/02-web-overview-dark.jpg',
      'images/apps/switchboard/03-web-chat.jpg',
      'images/apps/switchboard/06-ios-home.jpg',
      'images/apps/switchboard/08-ios-approvals.jpg',
    ],
    captions: {
      'images/apps/switchboard/08-ios-approvals.jpg': 'The same kind of request on the iPhone.',
    },
  },
  sponsuno: {
    short:
      'Sponsuno is a startup in the Youngpreneurs Zurich programme. The planned platform pairs athletes, sport clubs and culture clubs with sponsors from their own region, starting in German-speaking Switzerland. The website is live and ends in a waitlist. The product itself is not; its start is planned for the first quarter of 2027.',
    long: 'Sponsuno is the startup Alex is building with a team of four in the Youngpreneurs Zurich programme. The planned platform pairs athletes, sport clubs and culture clubs with sponsors from their region, starting in German-speaking Switzerland. The product itself is not live yet; the start is planned for the first quarter of 2027. What is public so far is the website. It asks who you are, then shows how it works, what it will cost, the team and the questions people ask, and ends in a waitlist. A company and an athlete need different answers, so there is one page for companies and one for athletes and clubs, each in its own words. Alex built the whole public side, from the logo to the waitlist.',
    price: 'Planned prices are on the website',
  },
}

const about = site.about.text.split(/(?<=\.)\s+/)

/** Who makes the apps, in three sentences: what site.ts says of me, then the first and the last sentence of the About text. */
export const pressMaker = [`I’m ${site.name}, a ${site.role.toLowerCase()} in Zurich and an ${site.employer.charAt(0).toLowerCase()}${site.employer.slice(1)}.`, about[0], about.at(-1)!]

/** The site's own mark, in the files the site itself uses. */
export const markFiles: { label: string; file: string; name: string }[] = [
  { label: 'Mark, vector', file: 'favicon.svg', name: 'alex-mark.svg' },
  { label: 'Mark on black', file: 'apple-touch-icon.png', name: 'alex-mark-180.png' },
  { label: 'Share card of this site', file: ogSitePath, name: 'alex-share-card.jpg' },
]

/** How the material may be used. It stands on the page and in every zip. */
export const pressUse = {
  purpose: 'These texts, icons and pictures are here for articles about the apps.',
  care: 'Please leave the logos and icons as they are: same shape, same colours, nothing added.',
}

/** The price in the words of apps.ts: "free" when the status says it out loud, else what the kit quotes, else nothing. */
export const priceOf = (app: App): string | undefined => (/\bfree and open source\b/i.test(app.status) ? 'Free and open source' : press[app.slug]?.price)

/** The screenshots a kit offers, in the order of the app's page. */
export function kitShots(app: App): AppShot[] {
  const chosen = press[app.slug]?.shots
  return chosen ? app.screenshots.filter((shot) => chosen.includes(shot.file)) : app.screenshots.slice(0, MAX_KIT_SHOTS)
}

/** What stands under a screenshot in the kit. */
export const kitCaption = (app: App, shot: AppShot): string => press[app.slug]?.captions?.[shot.file] ?? shot.caption ?? `${shot.alt}.`

/** One file to download, measured from the file itself (scripts/press.ts). */
export type PressFile = {
  label: string
  /** Path under public/. A zip is made by the build and has no file there. */
  file: string
  /** The name it is saved under. */
  name: string
  bytes: number
  width?: number
  height?: number
  /** A sentence that belongs to the file and stands under it. */
  note?: string
}

/** Everything there is to download for one app. `shots` has the order of kitShots(app). */
export type PressFiles = { zip: PressFile; icons: PressFile[]; card: PressFile; film?: PressFile; shots: PressFile[] }

export const wordCount = (text: string) => text.trim().split(/\s+/).length

/** 'PNG, 1024 × 1024, 409 kB'. Breaks between its parts only, never before a unit. */
export function fileFacts({ file, width, height, bytes }: PressFile): string {
  const size = bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : bytes >= 1000 ? `${Math.round(bytes / 1000)} kB` : `${bytes} bytes`
  const facts = [file.split('.').pop()!.toUpperCase(), width && height ? `${width} × ${height}` : null, size]
  return facts.filter((fact) => fact !== null).map((fact) => fact.replace(/ /g, '\u00a0')).join(', ')
}
