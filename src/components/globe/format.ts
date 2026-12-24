// What the bake (scripts/globe.ts) and the engine agree on: the camera, the file layout and the
// number packing. Pure TypeScript: no DOM, no three, no Node, so both sides can import it.
// Imports in this folder's shared files carry their .ts extension, because Node runs the bake directly.

/**
 * The camera. One set of numbers for the live globe and for the still picture, so the swap from
 * the picture to the canvas does not move a pixel.
 *
 * The globe is a unit sphere, north on +Y, lon 0 / lat 0 on +Z, east on +X. The camera sits on +Z
 * at `distance` radii and looks at the middle (a near-side perspective, as in old atlases: the disc
 * is still a whole globe, but its middle is about twice as large as on a far-away one).
 */
export const CAMERA = {
  /** Distance of the eye from the middle of the globe, in radii. */
  distance: 1.5,
  /** Radius of the limb as a share of half the box. The rest is room for the 1 px limb line. */
  limb: 0.996,
  /** Where the globe opens: [lon, lat] in the middle of the view. */
  view: [10, 50],
} as const

/** z (towards the eye) of the horizon plane: everything behind it is the far side. */
export const HORIZON = 1 / CAMERA.distance
/** Screen position in units of half the box: xy * FOCAL / (distance - z). */
export const FOCAL = CAMERA.limb * Math.sqrt(CAMERA.distance ** 2 - 1)
/** How far from the middle of the view a point can be and still be on the near side, in degrees. */
export const CAP_DEG = (Math.acos(HORIZON) * 180) / Math.PI
/** CSS pixels per radian in the middle of a globe that is `size` CSS pixels wide. */
export const pxPerRad = (size: number) => ((size / 2) * FOCAL) / (CAMERA.distance - 1)

/** Degrees are stored as 16 bit whole numbers: one step is 0.0055 degrees, about 600 m. */
export const QUANT = 32767 / 180

/** A town symbol is this share of the globe's width (9 px on a 700 px globe), never under the floor. */
export const SYMBOL = { share: 9 / 700, floor: 6.5, gap: 1.28 } as const
/** Town symbol diameter in CSS pixels for a globe `size` pixels wide. */
export const symbolSize = (size: number) => Math.max(SYMBOL.floor, size * SYMBOL.share)

/**
 * Near the limb a town symbol and a tag fade and shrink: full at `full` (depth towards the eye, about
 * 90% of the way out on the disc), gone at `gone` (about 99%). The disc is so foreshortened out
 * there that a few hundredths of depth are the last few pixels.
 */
export const LIMB_FADE = { gone: HORIZON + 0.05, full: HORIZON + 0.19, small: 0.6 } as const

/**
 * A tag is a plate on a stem, far wider than the place's foot it stands on, so the plate has rules
 * of its own. All in shares of the limb's radius, measured to the plate's farthest corner:
 * past `turn` a plate that opens outward opens towards the middle of the disc instead (and goes
 * back to the side the bake chose inside `back`), unless it would then lie on the shape it names;
 * from `full` on it fades and shrinks, and at `gone`, still inside the limb, there is none.
 * Nothing of a tag ever hangs over the edge.
 */
export const TAG_ROOM = { turn: 0.9, back: 0.86, full: 0.9, gone: 0.985 } as const
/** The stem lengths a tag can have, in CSS pixels. The bake picks one; the live globe may take a longer one to lift a plate off a shape. */
export const TAG_STEMS = [14, 22, 32, 44, 58, 72] as const

export const MAGIC = 'ATLS'
export const VERSION = 1
/** Size of the squares the land is cut into, in degrees (see the land section in scripts/globe.ts). */
export const CELL = 3

export type AtlasSpot = { at: [lon: number, lat: number]; side: 'left' | 'right'; stem: number; drop?: boolean }
/**
 * Where a place's tag stands. `alt` is the best spot whose plate opens to the other side, on a foot
 * of its own: the live globe moves the tag there when the first spot runs out of room near the edge.
 */
export type AtlasTag = AtlasSpot & { alt?: AtlasSpot }

export type AtlasPlace = {
  iso: string
  name: string
  status: 'home' | 'visited'
  /** 'shape': drawn as its outline. 'symbol': too small to draw, it gets the town symbol. */
  draw: 'shape' | 'symbol'
  /** The middle of the place as drawn. Symbols sit here; the list measures its kilometres to it. */
  label: [lon: number, lat: number]
  /** Where the view turns to when the place is marked (Zurich for home, else the label point). */
  turn: [lon: number, lat: number]
  /**
   * Where the tag's stem stands, to which side its plate opens, and how long the stem is in CSS pixels.
   * `drop`: the tag hangs below its foot instead of standing on it (Switzerland and Monaco, with the sea to the south).
   */
  tag: AtlasTag
  /** The same for the phone's globe: it is smaller and its plate is another, so the tag has a spot of its own there. */
  tagPhone?: AtlasTag
  /**
   * West, south, east, north of what is drawn, in degrees. A place that lies across the
   * antimeridian (Russia, Fiji) is kept in one piece: its east is then beyond 180, or its west
   * beyond -180, and the stored longitudes are read the same way (unwrapLon below).
   */
  box: [number, number, number, number]
  /** Shapes only. First vertex and vertex count in the fill buffer. */
  vertices?: [start: number, count: number]
  /** Shapes only. First index and index count in the fill index buffer (indices are local to the place). */
  indices?: [start: number, count: number]
  /** Shapes only. The outlines for hit testing: [first vertex, count], local to the place. Even-odd over all of them. */
  rings?: [start: number, count: number][]
  /** Symbols only. Index of another symbol so close that the two are pushed apart on screen. */
  partner?: number
}

/** A longitude in -180..180 as a place with this box reads it: in one piece with the rest of the place. */
export function unwrapLon(lon: number, box: readonly number[]): number {
  if (box[2] > 180 && lon < box[0] - 0.01) return lon + 360
  if (box[0] < -180 && lon > box[2] + 0.01) return lon - 360
  return lon
}

/** name -> [byte offset after the header, byte length, number of values] */
export type AtlasSections = Record<
  'landCount' | 'landXY' | 'landCoast' | 'fillXY' | 'fillIndex' | 'borderCount' | 'borderXY' | 'gridCount' | 'gridXY',
  [offset: number, bytes: number, count: number]
>

export type AtlasHeader = {
  version: number
  /** travelHash() of the list the file was baked from. */
  hash: string
  camera: { distance: number; limb: number; view: [number, number] }
  places: AtlasPlace[]
  sections: AtlasSections
}

/**
 * Packs whole numbers that change little from one to the next (a coastline, an index list):
 * each value is stored as the difference to the value `stride` places earlier, sign folded into
 * the lowest bit, low bytes first and high bytes after. gzip then has long runs to work with.
 */
export function packInt16(values: ArrayLike<number>, stride = 1): Uint8Array {
  const n = values.length
  const out = new Uint8Array(n * 2)
  for (let i = 0; i < n; i++) {
    const delta = ((values[i] - (i >= stride ? values[i - stride] : 0)) << 16) >> 16 // wraps like an Int16
    const folded = ((delta << 1) ^ (delta >> 15)) & 0xffff
    out[i] = folded & 0xff
    out[n + i] = folded >> 8
  }
  return out
}

/** The reverse of packInt16. */
export function unpackInt16(bytes: Uint8Array, count: number, stride = 1): Int16Array {
  const out = new Int16Array(count)
  for (let i = 0; i < count; i++) {
    const folded = bytes[i] | (bytes[count + i] << 8)
    const delta = (folded >>> 1) ^ -(folded & 1)
    out[i] = delta + (i >= stride ? out[i - stride] : 0)
  }
  return out
}
