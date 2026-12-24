// Pure data: no imports from the bundler, the DOM or React.
// The logos and photos that stand next to a word in the running text, and the words they belong to.
// Files in public/images/marks. Logos: Devicon (MIT); Claude and CSS from svgl; LinkedIn and X from Simple Icons (CC0);
// the Swiss flag from flag-icons (MIT).
// The marks belong to their owners. Photos, all CC0:
//   iphone  commons.wikimedia.org/wiki/File:Cosmic_Orange_iPhone_17_Pro_Max.jpg, Ahmad Ali Karim
//   mac     flickr.com/photos/90649494@N05/24268617074, ohrie (the screen filled with orange)
//   zurich  commons.wikimedia.org/wiki/File:Zurich_city_center.jpg, Lovasoa

export type Mark = {
  /** The tile behind the logo. Without one the logo is a square itself and fills the tile. */
  ground?: string
}

/** Each has its file at images/marks/<name>.svg. */
export const marks = {
  react: { ground: '#0b0b0b' },
  typescript: {},
  javascript: {},
  html: { ground: '#ffffff' },
  css: {},
  java: { ground: '#ffffff' },
  swift: { ground: '#ffffff' },
  spring: { ground: '#ffffff' },
  electron: { ground: '#1b1c26' },
  sqlite: { ground: '#ffffff' },
  supabase: { ground: '#1c1c1c' },
  expo: { ground: '#ffffff' },
  vite: { ground: '#ffffff' },
  claude: { ground: '#ffffff' },
  chrome: { ground: '#ffffff' },
  cloudflare: { ground: '#ffffff' },
  github: { ground: '#ffffff' },
  linkedin: { ground: '#0a66c2' },
  x: { ground: '#0b0b0b' },
  homebrew: { ground: '#ffffff' },
  tailwind: { ground: '#0b1120' },
  node: { ground: '#ffffff' },
  switzerland: {},
} as const satisfies Record<string, Mark>

export type MarkId = keyof typeof marks

/** Photos, at images/marks/<name>.webp, with their size. */
export const photos = {
  iphone: { width: 160, height: 333 },
  mac: { width: 300, height: 235 },
  zurich: { width: 400, height: 236 },
} as const

export type PhotoId = keyof typeof photos

/** What a word brings with it: a logo, a photo, or the icon of one of the apps. */
export type Sign = { mark: MarkId } | { photo: PhotoId } | { app: string }

/** Words as they are written in the texts. Where two start alike the longer one is found first. */
export const signs: Record<string, Sign> = {
  React: { mark: 'react' },
  TypeScript: { mark: 'typescript' },
  JavaScript: { mark: 'javascript' },
  HTML: { mark: 'html' },
  CSS: { mark: 'css' },
  Java: { mark: 'java' },
  Swift: { mark: 'swift' },
  SwiftUI: { mark: 'swift' },
  'Spring Boot': { mark: 'spring' },
  Electron: { mark: 'electron' },
  SQLite: { mark: 'sqlite' },
  Supabase: { mark: 'supabase' },
  'Supabase Realtime': { mark: 'supabase' },
  Expo: { mark: 'expo' },
  'React Native': { mark: 'react' },
  Vite: { mark: 'vite' },
  Node: { mark: 'node' },
  Tailwind: { mark: 'tailwind' },
  Claude: { mark: 'claude' },
  // A name of its own, so the logo stands behind it and not in the middle.
  'Claude Code': { mark: 'claude' },
  Chromium: { mark: 'chrome' },
  Chrome: { mark: 'chrome' },
  Cloudflare: { mark: 'cloudflare' },
  GitHub: { mark: 'github' },
  Homebrew: { mark: 'homebrew' },
  iPhone: { photo: 'iphone' },
  Mac: { photo: 'mac' },
  Zurich: { photo: 'zurich' },
  Switzerland: { mark: 'switzerland' },
  Backstage: { app: 'backstage' },
  Tabbit: { app: 'tabbit' },
  Lernspur: { app: 'lernspur' },
  Switchboard: { app: 'switchboard' },
  Sponsuno: { app: 'sponsuno' },
  ROCHADE: { app: 'rochade' },
  Smartii: { app: 'smartii' },
}
