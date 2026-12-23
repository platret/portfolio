// Fetches public/globe/atlas.bin and unpacks it into arrays the engine hands straight to the GPU.
// No three, no React. The work is cut into short steps so it never holds the main thread for long.

import { CAMERA, HORIZON, MAGIC, QUANT, VERSION, unpackInt16, unwrapLon } from './format.ts'
import type { AtlasHeader, AtlasPlace } from './format.ts'
import { RAD, toSphere } from './view.ts'

/** What a line instance is: the shader draws each kind its own way (shaders.ts). */
export const STYLE = { grid: 0, coast: 1, border: 2, limb: 3, symbol: 4 } as const
/** Floats per line instance: from xyz, to xyz, style, place number. */
export const LINE_STRIDE = 8

export type Atlas = {
  header: AtlasHeader
  /** The land I have not been to, as triangle fans for the stencil buffer: xyz per vertex, and the fan indices. */
  landPosition: Float32Array
  landIndex: Uint32Array
  /** The visited shapes: xyz per vertex, the place number per vertex (1 = first place), triangle indices. */
  fillPosition: Float32Array
  fillPlace: Float32Array
  fillIndex: Uint32Array
  /** [lon, lat] in degrees of every fill vertex, for hit testing (the outlines come first, see AtlasPlace.rings). */
  fillLonLat: Float32Array
  /** The graticule, drawn under the shapes. LINE_STRIDE floats per segment. */
  under: Float32Array
  /** Coast, inner borders, limb and town symbols, drawn over the shapes. LINE_STRIDE floats per segment. */
  over: Float32Array
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  // The file is stored gzipped, because hosts do not compress a .bin on the way. A host that does
  // unpack it for us delivers the plain bytes: the first two bytes tell which it is.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  if (typeof DecompressionStream === 'undefined') return null
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * Loads and unpacks the baked globe. Never rejects: null means "no live globe", for whatever reason
 * (offline, an old browser, a file from another version), and the still picture stays.
 * `url` is asset('globe/atlas.bin'), so the site also works under /portfolio/.
 */
export async function loadAtlas(url: string, signal?: AbortSignal): Promise<Atlas | null> {
  try {
    const response = await fetch(url, { signal })
    if (!response.ok) return null
    const file = await inflate(new Uint8Array(await response.arrayBuffer()))
    if (!file || file.length < 12 || String.fromCharCode(file[0], file[1], file[2], file[3]) !== MAGIC) return null
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
    if (view.getUint32(4, true) !== VERSION) return null
    const headerLength = view.getUint32(8, true)
    const header = JSON.parse(new TextDecoder().decode(file.subarray(12, 12 + headerLength))) as AtlasHeader
    // A file baked for another camera would not line up with the still picture.
    if (header.camera.distance !== CAMERA.distance || header.camera.limb !== CAMERA.limb) return null
    const body = 12 + headerLength
    const part = (name: keyof AtlasHeader['sections']) => {
      const [offset, bytes, count] = header.sections[name]
      return { bytes: file.subarray(body + offset, body + offset + bytes), count }
    }
    const counts = (name: 'landCount' | 'borderCount' | 'gridCount') => {
      const { bytes, count } = part(name)
      const out = new Uint16Array(count)
      for (let i = 0; i < count; i++) out[i] = bytes[i * 2] | (bytes[i * 2 + 1] << 8)
      return out
    }
    const pairs = (name: 'landXY' | 'fillXY' | 'borderXY' | 'gridXY') => {
      const { bytes, count } = part(name)
      return unpackInt16(bytes, count, 2)
    }
    /** Whole-number degrees -> points on the unit sphere. */
    const sphere = (xy: Int16Array) => {
      const out = new Float32Array((xy.length / 2) * 3)
      for (let i = 0, o = 0; i < xy.length; i += 2, o += 3) toSphere(xy[i] / QUANT, xy[i + 1] / QUANT, out, o)
      return out
    }

    // Land: every piece is a small outline. A fan from its first point fills it in the stencil buffer.
    const landCount = counts('landCount')
    const landPosition = sphere(pairs('landXY'))
    const coast = part('landCoast').bytes
    let fanIndices = 0
    let coastSegments = 0
    for (let i = 0; i < landCount.length; i++) fanIndices += (landCount[i] - 2) * 3
    for (let i = 0; i < landPosition.length / 3; i++) coastSegments += (coast[i >> 3] >> (i & 7)) & 1
    await pause()

    const landIndex = new Uint32Array(fanIndices)
    for (let piece = 0, base = 0, o = 0; piece < landCount.length; base += landCount[piece++])
      for (let k = 1; k < landCount[piece] - 1; k++) {
        landIndex[o++] = base
        landIndex[o++] = base + k
        landIndex[o++] = base + k + 1
      }
    await pause()

    // Visited shapes.
    const fillXY = pairs('fillXY')
    const fillPosition = sphere(fillXY)
    const fillLonLat = new Float32Array(fillXY.length)
    for (let i = 0; i < fillXY.length; i++) fillLonLat[i] = fillXY[i] / QUANT
    // A place across the antimeridian is stored in -180..180 like everything else; for hit testing its
    // outlines are read in one piece (see AtlasPlace.box).
    for (const place of header.places) {
      if (!place.vertices || (place.box[2] <= 180 && place.box[0] >= -180)) continue
      for (let i = place.vertices[0]; i < place.vertices[0] + place.vertices[1]; i++) fillLonLat[i * 2] = unwrapLon(fillLonLat[i * 2], place.box)
    }
    const fillPlace = new Float32Array(fillXY.length / 2)
    const local = unpackInt16(part('fillIndex').bytes, part('fillIndex').count, 1)
    const fillIndex = new Uint32Array(local.length)
    header.places.forEach((place, index) => {
      if (!place.vertices || !place.indices) return
      fillPlace.fill(index + 1, place.vertices[0], place.vertices[0] + place.vertices[1])
      for (let i = place.indices[0]; i < place.indices[0] + place.indices[1]; i++) fillIndex[i] = local[i] + place.vertices[0]
    })
    await pause()

    // Lines.
    const polylines = (count: Uint16Array, xyz: Float32Array, style: number, out: Float32Array, at: number) => {
      for (let line = 0, base = 0; line < count.length; base += count[line++])
        for (let k = 0; k < count[line] - 1; k++, at += LINE_STRIDE) {
          out.set(xyz.subarray((base + k) * 3, (base + k) * 3 + 6), at)
          out[at + 6] = style
        }
      return at
    }
    const gridCount = counts('gridCount')
    let gridSegments = 0
    for (let i = 0; i < gridCount.length; i++) gridSegments += gridCount[i] - 1
    const under = new Float32Array(gridSegments * LINE_STRIDE)
    polylines(gridCount, sphere(pairs('gridXY')), STYLE.grid, under, 0)

    const borderCount = counts('borderCount')
    let borderSegments = 0
    for (let i = 0; i < borderCount.length; i++) borderSegments += borderCount[i] - 1
    const symbols = header.places.filter((place) => place.draw === 'symbol')
    const LIMB_STEPS = 256
    const over = new Float32Array((coastSegments + borderSegments + LIMB_STEPS + symbols.length) * LINE_STRIDE)
    let at = 0
    // Coast: the flagged edges of the land pieces.
    for (let piece = 0, base = 0; piece < landCount.length; base += landCount[piece++])
      for (let k = 0; k < landCount[piece]; k++) {
        const i = base + k
        if (!((coast[i >> 3] >> (i & 7)) & 1)) continue
        const next = base + ((k + 1) % landCount[piece])
        over.set(landPosition.subarray(i * 3, i * 3 + 3), at)
        over.set(landPosition.subarray(next * 3, next * 3 + 3), at + 3)
        over[at + 6] = STYLE.coast
        at += LINE_STRIDE
      }
    await pause()
    at = polylines(borderCount, sphere(pairs('borderXY')), STYLE.border, over, at)
    // The limb: the circle where the globe turns away from the eye. It does not turn with the globe.
    const limbRadius = Math.sqrt(1 - HORIZON * HORIZON)
    for (let k = 0; k < LIMB_STEPS; k++, at += LINE_STRIDE) {
      const a = (k / LIMB_STEPS) * 2 * Math.PI
      const b = ((k + 1) / LIMB_STEPS) * 2 * Math.PI
      over.set([Math.cos(a) * limbRadius, Math.sin(a) * limbRadius, HORIZON, Math.cos(b) * limbRadius, Math.sin(b) * limbRadius, HORIZON, STYLE.limb, 0], at)
    }
    // Town symbols: the place itself, and the neighbour it must keep clear of (itself when it has none).
    header.places.forEach((place, index) => {
      if (place.draw !== 'symbol') return
      const other = place.partner === undefined ? place : header.places[place.partner]
      toSphere(place.label[0], place.label[1], over, at)
      toSphere(other.label[0], other.label[1], over, at + 3)
      over[at + 6] = STYLE.symbol
      over[at + 7] = index + 1
      at += LINE_STRIDE
    })

    return { header, landPosition, landIndex, fillPosition, fillPlace, fillIndex, fillLonLat, under, over }
  } catch {
    return null
  }
}

/** Is [lon, lat] inside the place as drawn? `lonLat` is Atlas.fillLonLat. Even-odd over the place's outlines; false for a symbol. */
export function insidePlace(place: AtlasPlace, lonLat: Float32Array, lon: number, lat: number): boolean {
  if (!place.vertices || !place.rings) return false
  const [west, south, east, north] = place.box
  lon = unwrapLon(lon, place.box)
  if (lon < west || lon > east || lat < south || lat > north) return false
  let odd = false
  for (const [start, count] of place.rings) {
    const first = place.vertices[0] + start
    for (let i = first, j = first + count - 1; i < first + count; j = i++) {
      const yi = lonLat[i * 2 + 1]
      const yj = lonLat[j * 2 + 1]
      if (yi > lat !== yj > lat && lon < ((lonLat[j * 2] - lonLat[i * 2]) * (lat - yi)) / (yj - yi) + lonLat[i * 2]) odd = !odd
    }
  }
  return odd
}

/** yaw and pitch of the view that has [lon, lat] in its middle. */
export const viewOf = (lon: number, lat: number) => ({ yaw: -lon * RAD, pitch: lat * RAD })
