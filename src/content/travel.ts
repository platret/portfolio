// Pure data: no imports from the bundler, the DOM or React.
//
// The places I have been to, for the globe on the About page.
// To add one: add a line to `places`, run `npm run globe`, commit (the script redraws public/globe/).

export type Place = {
  /** ISO 3166-1 alpha-2, shown in the list: 'IT'. */
  iso: string
  /** Natural Earth numeric id, as world-atlas stores it: a string, leading zeros kept ('056'). */
  id: string
  name: string
  status: 'home' | 'visited'
  /** A region of another country, not a country: it is not counted in the heading. */
  kind?: 'region'
  /** The country a region belongs to, shown as a quiet note in its row. */
  of?: string
}

/** A point on the map: [longitude, latitude] in degrees, east and north positive. */
export type LonLat = readonly [lon: number, lat: number]

/** Where I live. Distances in the list are measured from here. */
export const homeCity = { name: 'Zurich', at: [8.54, 47.37] } as const satisfies { name: string; at: LonLat }

export const places: Place[] = [
  { iso: 'CH', id: '756', name: 'Switzerland', status: 'home' },
  { iso: 'ES', id: '724', name: 'Spain', status: 'visited' },
  { iso: 'PT', id: '620', name: 'Portugal', status: 'visited' },
  { iso: 'MC', id: '492', name: 'Monaco', status: 'visited' },
  { iso: 'FR', id: '250', name: 'France', status: 'visited' },
  { iso: 'GB', id: '826', name: 'United Kingdom', status: 'visited' },
  { iso: 'NL', id: '528', name: 'Netherlands', status: 'visited' },
  { iso: 'BE', id: '056', name: 'Belgium', status: 'visited' },
  { iso: 'DE', id: '276', name: 'Germany', status: 'visited' },
  { iso: 'IT', id: '380', name: 'Italy', status: 'visited' },
  { iso: 'AT', id: '040', name: 'Austria', status: 'visited' },
  { iso: 'CZ', id: '203', name: 'Czechia', status: 'visited' },
  { iso: 'DK', id: '208', name: 'Denmark', status: 'visited' },
  { iso: 'SE', id: '752', name: 'Sweden', status: 'visited' },
  { iso: 'NO', id: '578', name: 'Norway', status: 'visited' },
  { iso: 'PL', id: '616', name: 'Poland', status: 'visited' },
  { iso: 'RS', id: '688', name: 'Serbia', status: 'visited' },
  { iso: 'VA', id: '336', name: 'Vatican City', status: 'visited' },
  { iso: 'LU', id: '442', name: 'Luxembourg', status: 'visited' },
  { iso: 'CN', id: '156', name: 'China', status: 'visited' },
  { iso: 'HK', id: '344', name: 'Hong Kong', status: 'visited', kind: 'region', of: 'China' },
  { iso: 'MO', id: '446', name: 'Macau', status: 'visited', kind: 'region', of: 'China' },
]

/** The words of the section, for both About pages and the plain-text page. The numbers are counted where they are printed. */
export const travelText = {
  label: "Where I've been",
  /** After the counted number: "20 countries," and then, quieter, "so far." */
  heading: ['countries,', 'so far.'],
  lead: [`I live in ${homeCity.name}.`, 'Everything else here was a trip.'],
  /** The right cell of the home row, and the head of the kilometre column. */
  home: 'Home',
  distance: `km from ${homeCity.name}`,
  key: { home: 'Home', visited: 'Been there', symbol: 'Too small to draw' },
  hint: 'Drag to turn',
} as const

/** The numbers the section prints. Counted, never typed. */
export function travelCounts(list: readonly Place[] = places) {
  const regions = list.filter((place) => place.kind === 'region').length
  const home = list.filter((place) => place.status === 'home').length
  return {
    /** Every line of the list: 22. */
    places: list.length,
    /** Places that are not regions, home included: the number in the heading (20). */
    countries: list.length - regions,
    /** Regions of another country (2). The line above the list says "20 countries, 2 regions". */
    regions,
    /** Places that are not home, regions included. */
    visited: list.length - home,
    home,
  }
}

/** Great-circle distance in km, rounded to 10. */
export function distanceKm(from: LonLat, to: LonLat): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((to[1] - from[1]) * rad) / 2) ** 2 +
    Math.cos(from[1] * rad) * Math.cos(to[1] * rad) * Math.sin(((to[0] - from[0]) * rad) / 2) ** 2
  return Math.round((2 * 6371 * Math.asin(Math.sqrt(h))) / 10) * 10
}

export type TravelRow = {
  place: Place
  /** From Zurich to the place's label point, rounded to 10. 0 for home. */
  km: number
}

/**
 * The list in display order: home first, then nearest first (ties by name).
 * `points` are the label points the bake wrote (LABEL_POINTS in src/components/globe/points.ts):
 * the middle of each place as drawn, which is what the kilometres are measured to.
 */
export function travelRows(points: Readonly<Record<string, LonLat>>, list: readonly Place[] = places): TravelRow[] {
  return list
    .map((place) => {
      const at = points[place.iso]
      return { place, km: place.status === 'home' || !at ? 0 : distanceKm(homeCity.at, at) }
    })
    .sort(
      (a, b) =>
        Number(b.place.status === 'home') - Number(a.place.status === 'home') || a.km - b.km || a.place.name.localeCompare(b.place.name),
    )
}

/** "1,010": the kilometres as the list prints them. */
export const formatKm = (km: number) => km.toLocaleString('en-US')

/** A row as a sentence, in the plain text of the page: "Germany, about 430 km from Zurich". The buttons of the list
 *  say the same to a screen reader, from what they show. */
export function rowLabel(row: TravelRow): string {
  const { place, km } = row
  const what = place.kind === 'region' && place.of ? `${place.name}, ${place.of}` : place.name
  return place.status === 'home' ? `${what}, home` : `${what}, about ${formatKm(km)} km from ${homeCity.name}`
}

/**
 * A fingerprint of the list. The bake stores it in public/globe/ and `npm run check` compares,
 * so a place added here without running `npm run globe` fails the build instead of missing on the map.
 */
export function travelHash(list: readonly Place[] = places): string {
  const text = JSON.stringify([homeCity.at, list.map((p) => [p.iso, p.id, p.name, p.status, p.kind ?? '', p.of ?? ''])])
  // FNV-1a, 32 bit, twice with different seeds: enough to tell two lists apart.
  const run = (seed: number) => {
    let h = seed
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    return (h >>> 0).toString(16).padStart(8, '0')
  }
  return run(0x811c9dc5) + run(0x9747b28c)
}
