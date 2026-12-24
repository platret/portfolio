// Written by `npm run globe` (scripts/globe.ts). Do not edit: change src/content/travel.ts and run it again.
// What the list needs from the map without loading it: where each place is, and which are too small to draw.

/** travelHash() of the list these were baked from. */
export const BAKED_HASH = 'a1a1b50bc9254ef4'

/** The label point of every place, [lon, lat]: the list measures its kilometres to it. */
export const LABEL_POINTS: Readonly<Record<string, readonly [number, number]>> = {
  CH: [8.21, 46.83],
  ES: [-3.57, 40.37],
  PT: [-8.1, 39.65],
  MC: [7.41, 43.75],
  FR: [2.46, 46.57],
  GB: [-1.82, 53.8],
  NL: [5.63, 52.28],
  BE: [4.65, 50.64],
  DE: [10.35, 51.03],
  IT: [12.37, 43.23],
  AT: [14.11, 47.59],
  CZ: [15.32, 49.74],
  DK: [9.35, 56.23],
  SE: [15.42, 62.41],
  NO: [10.61, 62.72],
  PL: [19.42, 52.11],
  RS: [20.81, 44.21],
  VA: [12.43, 41.9],
  LU: [6.07, 49.77],
  CN: [103.22, 35.87],
  HK: [114.14, 22.44],
  MO: [113.51, 22.22],
}

/** Places too small to draw: the globe shows a town symbol for them. */
export const SYMBOL_PLACES: readonly string[] = ['MC', 'VA', 'HK', 'MO']
