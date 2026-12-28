# Alex, portfolio

Type-led editorial portfolio. Vite, React, TypeScript and Tailwind, with Lenis smooth scroll and Framer Motion entrances.

Live at https://alexplatret.com (Cloudflare) and mirrored at https://platret.github.io/portfolio/ (GitHub Pages).

## Run

```sh
npm install
npm run dev
```

`npm run build` checks the content, type-checks and builds into `dist`. `npm run check` runs the content check alone. `npm run lint` runs oxlint.

## Pages

| Path | Page | Source |
|---|---|---|
| `/` | Home: hero, one sentence about Alex, the apps band with the newest app's film, competitions and four doors to the other pages | `src/pages/Home.tsx` |
| `/apps` | Apps index: a dock with every icon, then one colour card per app. `?kind=iphone`, `web`, `games`, `desktop` or `tools` shows one kind | `src/pages/Apps.tsx` |
| `/apps/<slug>` | One app: links, screenshots, description, highlights, stack, the next three apps | `src/pages/AppDetail.tsx` |
| `/history` | The timeline: a dock of years, the year turning on the left, cards on the right | `src/pages/History.tsx` |
| `/competitions` | A dock of results, then ICT Skills Battle, Regionals, ZentralHack, the national final and Youngpreneurs | `src/pages/Competitions.tsx` |
| `/about` | About and Now | `src/pages/About.tsx` |
| `/press` | Press kit: for each app its line and two texts to copy, its icon, screenshots and links, and one zip with all of it. `/press#<slug>` jumps to an app. Not in the header: the footer and every app page link to it | `src/pages/Press.tsx` |
| anything else | Not found, rendered in place, with a dot to catch (`src/components/DotChase.tsx`) | `src/pages/NotFound.tsx` |

Contact is not a page. It is the footer, which closes every page (`#contact`).

The old one-page anchors still work: `/#work`, `/#feature-sponsuno`, `/#feature-lernspur`, `/#hackathon`, `/#now`, `/#about` and `/#path` land on the page that replaced them (`legacyHashes` in `src/content/nav.ts`). The address of a page that is gone leads on as well: add it to `movedPages` there, and the build writes a line in `_redirects` (Cloudflare answers with a 301) and a small HTML file that sends the browser on (GitHub Pages).

## Edit content

Content is plain data in `src/content`:

- `apps.ts`: the apps catalogue, one object per app (see below)
- `site.ts`: name, role, status chip, intro, now, about, facts, links
- `nav.ts`: the header items, their page titles and descriptions, the old anchors
- `history.ts`: the timeline and one line per year (`chapters`). `kind` gives a card its colour; `figure`, `words` or `app` gives it its picture
- `competitions.ts`: the results, the placements (`ranks`) and the Youngpreneurs block
- `hackathon.ts`: the ZentralHack section of the Competitions page and the project that came out of it. Only that page loads it
- `press.ts`: the press kit's two texts per app, its large icons and which screenshots it offers (see Press kit)
- `travel.ts`: the places on the globe on the About page, the home town and the words of that section (see Add a country)

Image paths are written relative to `public/` (`images/portrait.png`) and resolved in components with `asset()`.

## Add an app

1. Make a folder `public/images/apps/<slug>/`. The slug is the last part of the address, `/apps/<slug>`: lowercase letters, digits and hyphens.
2. Put `icon.png` in it, 256 px wide or smaller (`sips -Z 256 icon.png`). Leave it out if the app has no icon: the page then shows a plate with the first letter of the name. Put the same drawing in 512 px beside it and name it in `iconLarge`, for the app's own page.
3. Put the screenshots in the same folder. JPEG or PNG, any number, also none.
4. Add one object to the `apps` array in `src/content/apps.ts`. The comments on the `App` type explain every field. Where you put it inside its group is where it appears on the index.
5. Draw its share card: `npm run og -- <slug>` (see Share cards below), and the smaller copies of its screenshots, its icon and its film's poster: `npm run shots` (`brew install webp` once). Commit `copies/` and `scripts/shots.json` with it; run it again when one of them changes.
6. Write its two texts for the press kit in `src/content/press.ts` (see Press kit).
7. Run `npm run check`. It names the app and the field when a file is missing, a tagline is longer than 80 characters, a screenshot is not the size its frame expects or the share card is missing, and it prints the `width` and `height` to add.

Rules the check cannot see:

- `installUrl` is for something a visitor can install: a download with a build in it or a store page. A release that only holds the source is a `repoUrl`.
- Set `liveUrl` only when the address answers today.
- A screenshot's `frame` is `phone`, `browser`, `desktop` (a window with the app's name) or `none`. Phone and wide screenshots end up in two separate strips.
- A `browser` screenshot can carry a `video`: a short muted MP4 loop that plays in place of the still while it is in view, with a pause button. The still stays the poster and is what people with reduced motion see.
- `card` is the look of the app's card: `tint` is its colour, `light: true` sets light text on a dark tint, `cover` picks the screenshot it shows. `SHOWCASE` is the order of the dock and the cards.
- `featured` (a number from 1 to 8) keeps an app in the list beside the film on the home page. The Apps row further down shows every icon, in the order of `SHOWCASE`.
- Do not point a path at a file named like `icon 2.png`. Those are iCloud copies.

## Press kit

`/press` is for someone who writes about an app. Name, line, status, platforms, links and captions come from `apps.ts`; `src/content/press.ts` adds, per app:

- `short` (40 to 60 words) and `long` (105 to 135 words). Only facts the app's page states, written about Alex and not as him, so the text can be pasted. The check counts the words and fails when a text names a figure that the app's entry in `apps.ts` does not have, for example after a new version. It cannot see whether a sentence is still true: read both texts when an app's description changes.
- `price`, only when `apps.ts` says something about it. "Free and open source" is read from the status.
- `icons`: square PNG files, largest first, never scaled up. Without it the kit offers the small icon the site shows.
- `shots`: three to five of the app's screenshots. Without it the kit offers its first five.
- Larger screenshots for print need no entry: a file with the same name in `public/images/apps/<slug>/press/` is what the kit hands out instead. The Backstage and Tabbit websites are there at 2880 x 1800, taken in Chromium at 1440 x 900 with a device scale of 2.
- `captions`: a caption for a screenshot that has none in `apps.ts`, or whose caption there speaks as Alex.
- `filmNote`: what in the film is staged, in the words of the app's own site. It stands under the film on the page and in the zip's text file.

The zips are not in the repository. The build makes `press/<slug>.zip` from these files (`scripts/press.ts`), as it makes the sitemap, so they are always as new as the page; `npm run dev` makes them when they are asked for. The sizes on the page are measured from the files as well.

## Add a country

The globe on the About page ("Where I've been", `/about#travel`) and the list next to it come from `places` in `src/content/travel.ts`.

1. Add one line to `places`: `{ iso: 'JP', id: '392', name: 'Japan', status: 'visited' }`. `iso` is the two-letter code shown in the list. `id` is the country's ISO 3166-1 numeric code as a string of three digits, zeros kept (`'056'` for Belgium): the map data finds the shape by it. A region of another country (Hong Kong) also gets `kind: 'region'` and `of: 'China'`; it is listed but not counted in the heading.
2. Run `npm run globe`. It redraws `public/globe/atlas.bin` (the shapes), `public/globe/still.svg` (the picture shown before the live globe, and for good without WebGL) and `src/components/globe/points.ts` (the point each distance is measured to). A place too small to draw gets a symbol by itself. The script prints a table: what it kept and dropped of each place, and where each tag stands.
3. Run `npm run check`, then commit `travel.ts` together with the three files. The check fails when one of the three is older than the list, when a place has no shape, or when there is not exactly one `status: 'home'`.

What is drawn of a country: its largest piece of land, everything else on that same landmass (Alaska with the United States, Kaliningrad with Russia) and every island within 300 km of a part already kept. Islands and territories further away are left out (Hawaii, French Guiana, the Canaries), and the table says which. A country that crosses the 180th meridian (Russia, Fiji) needs nothing special. Where a tag stands is chosen by the script, once for the desktop and once for the phone: above the place or hanging below it, clear of the place it names, never on Switzerland, and on as little of the other visited places as it can. The table says what each tag still lies on.

The heading's number, the line above the list, the distances, the order (nearest first) and the plain-text page (`scripts/text.ts`) are all counted from `places`; nothing else needs editing. The order of the lines in `places` does not matter. Distances are from `homeCity`, rounded to 10 km.

## Share cards and search

LinkedIn, Slack, iMessage and search engines read a page's tags from the HTML and never run the app. So the build (`scripts/seo.ts`) writes, next to `index.html`, one HTML file per page (`apps/sponsuno.html`, `history.html`, ...) with that page's title, description, canonical URL and share card, plus `sitemap.xml`, `robots.txt` and JSON-LD for the home page (a `Person` with GitHub and LinkedIn as `sameAs`) and for each app page (the app, its public repository and its breadcrumb, all from `apps.ts`). Both hosts serve `/apps/sponsuno` from `apps/sponsuno.html` without a redirect.

The share cards (1200 x 630) are images in `public/og/`, drawn from the content files by `npm run og` with Playwright and committed: `og/site.jpg` for the home and section pages, `og/apps/<slug>.jpg` for each app, `og/press.jpg` for the press kit (`npm run og -- press`). Run `npm run og -- <slug>` after changing an app's name, tagline, icon or first screenshot (`npx playwright install chromium` once). The site card takes the drawn name from `src/phone/NameLockup.tsx`; app cards take their colour from `card` in `apps.ts`. After a new look, change `OG_VERSION` in `src/content/og.ts`, because LinkedIn and others keep a picture by its address. To see a card the way LinkedIn does, paste the URL into the LinkedIn Post Inspector after deploying.

## Structure

- `src/App.tsx`: the shell around every page (skip link, header, `<main>`, footer, palette, toasts, grain, cursor)
- `src/router`: the route table (`routes.ts`) and a small in-house router (`router.tsx`). It loads a page's chunk first, then swaps the page, restores scroll through Lenis, moves focus to the new `h1` and sets the title, description and canonical URL
- `src/pages`: one component per route. Every page except Not found is its own chunk; React and Motion (with Lenis) get chunks of their own too (`vite.config.ts`), so a content change does not invalidate them. Motion components are `m.*` inside `LazyMotion` with `domAnimation`: use `m.div`, not `motion.div`
- `src/sections`: the larger blocks the pages are made of
- `src/components`: header, page head, section dock, fact rows, masked line reveal, ⌘K command palette, toasts, browser frame, grain, cursor
- `src/components/apps`: icon tile, dock, card, screen stage, kind filter, buttons and links of an app (`AppActions.tsx`), screenshot strip, phone frame, bands of the next three apps (`AppPager.tsx`). `ShotViewer.tsx` opens a strip's screenshots in place; it is a chunk of its own, and `useShotViewer.tsx` (in the strips) opens and closes it
- `src/components/globe`: the globe. `Globe.tsx` is the React part: it keeps the square, shows the still and loads the rest only when the section comes near the screen. `engine.ts`, `mount.ts`, `data.ts`, `shaders.ts` and `view.ts` are the three.js part, in a chunk of their own that no page loads up front. `useTravel.ts` ties the list and the globe together (pressed place, pointing, keys); `travel.css` is the list's and the key's look, `globe.css` the globe's. `format.ts` is the file format the bake script and the browser share
- `src/sections/Travel.tsx` and `src/phone/Travel.tsx`: the section on the desktop and on the phone About page
- `src/hooks`: Lenis, media queries, count-up, in-view, the easter eggs
- `src/lib`: paths, head tags, scroll helpers, catalogue helpers (`apps.ts`), motion constants, GLSL shaders
- `scripts/og.ts`: draws the share cards. `scripts/seo.ts`: the per-page HTML, sitemap, robots.txt and JSON-LD
- `scripts/press.ts`: the press kit's zips and the size of every download, for `src/components/press`
- `scripts/shots.ts`: draws the WebP copies the site serves instead of the full screenshots, icons, film posters and the pictures of my own (`npm run shots`). How wide they are is in `src/components/apps/stage.ts` for screenshots and in `src/content/pictures.ts` for the rest
- `scripts/preload.ts`: writes into each page's HTML which code, styles and top picture that page needs, for the desktop and for the phone, so the browser fetches them at once instead of finding them one after the other. A new page gets this once it is in `PAGE_FILES` there. When the picture at the top of a page changes, change it here too: the console says "preloaded but not used" when the two differ
- `scripts/globe.ts`: bakes the globe's files from `travel.ts` and world-atlas (`npm run globe`)
- `scripts/check-content.ts`: the content check. Node runs it directly, without a build step (Node 22.18 or later). `.node-version` pins Node 24 for the Cloudflare build and the Pages workflow, and `engines` in `package.json` states the minimum

Internal links use `Link` from `src/router/router.tsx` or `href()` from `src/lib/paths.ts`, never a hand-written `/path`, so the site works at `/` and at `/portfolio/`.

## Hosting

Both hosts serve the same build. Every page has an HTML file of its own (`history.html`, `apps/sponsuno.html`, ...), and any other address gets `404.html` with status 404, in which the router shows the Not found page.

- **Cloudflare** (alexplatret.com, base `/`): `wrangler.jsonc` serves `dist` and sets `"not_found_handling": "404-page"`.
- **GitHub Pages** (base `/portfolio/`): `.github/workflows/pages.yml` builds with `--base=/portfolio/`. The canonical tag of every page points at alexplatret.com.

**Caching** (Cloudflare only, Pages ignores it): `public/_headers` lets browsers keep the fonts for 30 days, and the build adds a rule for each file in `/assets`, kept for a year, because their names change with their content (`scripts/headers.ts`). HTML, `/images` and `/og` are checked with the server every time. Do not write a rule with a `*`: Cloudflare applies it to its 404 answers too, and a browser would keep a 404 from the minute after a deploy.

**Fonts** are in `public/fonts`, the three from Google Fonts with their licence texts, and declared at the top of `src/index.css`; no page asks Google for anything. Only `npm run og` still loads Inter Tight from Google, on your own machine. A new version of a font needs a new file name, in `index.css`, in the preload in `index.html` and in `public/_headers`. "Inter Tight Fallback" is Arial scaled to the same width and height, so the page does not jump when the real font arrives.

To check a build locally under both bases:

```sh
npm run build && npx vite preview
npm run build -- --base=/portfolio/ && npx vite preview --base=/portfolio/
```

## iCloud duplicates

This folder syncs through iCloud, which sometimes leaves copies named like `Toast 2.tsx`. They are ignored by git and excluded from the type check. Do not import them.
