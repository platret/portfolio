// Bakes the globe on the About page: everything the browser draws, ready to upload.
//
//   npm run globe
//
// Reads the places from src/content/travel.ts and the shapes from world-atlas (Natural Earth, 1:50m)
// and writes three files, all committed:
//
//   public/globe/atlas.bin             the geometry: a gzip stream holding a JSON header and packed numbers
//   public/globe/still.svg             a picture of the opening view, shown until the live globe is ready
//   src/components/globe/points.ts     the label point of every place, for the kilometres in the list
//
// The browser does no triangulation and reads no map format. Run this after every change to the list;
// `npm run check` fails when the files are older than the list.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { geoArea, geoCentroid, geoPath, geoProjection } from 'd3-geo'
import type { GeoContext, GeoPermissibleObjects } from 'd3-geo'
import earcut from 'earcut'
import { feature, merge, mesh } from 'topojson-client'
import type { GeometryCollection, GeometryObject, Topology } from 'topojson-specification'
import { homeCity, places, travelHash } from '../src/content/travel.ts'
import type { Place } from '../src/content/travel.ts'
import { CAMERA, CAP_DEG, CELL, FOCAL, LIMB_FADE, MAGIC, QUANT, SYMBOL, VERSION, packInt16, pxPerRad } from '../src/components/globe/format.ts'
import type { AtlasHeader, AtlasPlace, AtlasSections } from '../src/components/globe/format.ts'
import { RAD, nearLimb, nudge, project, toSphere } from '../src/components/globe/view.ts'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'public/globe')

type Pt = [number, number]
type Ring = Pt[] // closed: first point = last point
type Poly = Ring[] // [outer, ...holes]

// ---------- the rules, in one place ----------

/** The three colours of the still. The live globe gets its colours from the page. */
const INK = '#0b0b0b'
const PAPER = '#f2f0eb'
const ORANGE = '#ff4a17'

/** The globe size the rules below are judged at: the plate on a 1440 px desktop. */
const REFERENCE = 700

/**
 * Overseas parts. Natural Earth merges every territory into its country (French Guiana, the Canaries,
 * Svalbard, Bonaire). A place is drawn as its HOME REGION: the mainland (its largest polygon) and
 * every polygon that can be reached from it in hops of at most HOP_KM between coasts. The rule is
 * applied per place, from that place's own mainland, so nothing is tied to Europe:
 *   Spain keeps the Balearics and drops the Canaries (1,000 km), Portugal drops Madeira and the Azores,
 *   France keeps Corsica and drops Guiana, Reunion, Mayotte and the Antilles, the Netherlands drop the
 *   Caribbean islands, Norway drops Svalbard, Bear Island and Jan Mayen (420 km and more of open sea),
 *   China keeps the mainland, Hainan and the islands off its coast.
 * Taiwan is a shape of its own in Natural Earth (id 158), not part of China's: it stays unvisited
 * land. The bake stops if that ever changes (see the check after the rule runs).
 */
const HOP_KM = 300

/**
 * Too small to draw. A place whose home region would cover less than this many square pixels in the
 * middle of the reference globe gets the town symbol instead of a shape. Today: Monaco, Vatican City,
 * Hong Kong (16 px2) and Macau; Luxembourg (40 px2) is the smallest that is drawn.
 */
const SYMBOL_BELOW_PX2 = 24

/** Two symbols nearer than this are partners: they push each other apart on screen (Hong Kong, Macau). */
const PARTNER_DEG = 2

/**
 * Detail of the land I have not been to. It is all one 1:50m coastline, thinned out with distance:
 * untouched within NEAR_DEG of a visited place, then simplified more and more until, from FAR_DEG on,
 * a point may be off by TOL_FAR_DEG (about one pixel on the reference globe; at three pixels
 * Australia came out as a polygon) and islands under AREA_FAR_KM2 are left out, as in the 1:110m
 * set. One coastline, so there is no seam where two map scales would meet.
 */
const NEAR_DEG = 15
const FAR_DEG = 30
const TOL_FAR_DEG = 0.08
const AREA_FAR_KM2 = 2500

/** Longest edge of a fill triangle, in degrees: longer ones would cut the limb as a visible chord. */
const MAX_EDGE_DEG = 3
/** Longest piece of a line, in degrees, so lines follow the curve of the globe. */
const MAX_LINE_DEG = 2

// ---------- small geometry ----------

const EARTH_KM = 6371
const asPolys = (geometry: { type: string; coordinates: unknown }): Poly[] =>
  geometry.type === 'Polygon' ? [geometry.coordinates as Poly] : (geometry.coordinates as Poly[])

/** Area of a polygon in km2, whatever its winding. */
function areaKm2(poly: Poly): number {
  const a = geoArea({ type: 'Polygon', coordinates: poly })
  return (a > 2 * Math.PI ? 4 * Math.PI - a : a) * EARTH_KM ** 2
}

function centroidOf(poly: Poly): Pt {
  const c = geoCentroid({ type: 'Polygon', coordinates: poly })
  if (Number.isFinite(c[0]) && Number.isFinite(c[1])) return c
  const ring = poly[0].slice(0, -1)
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
}

/** Great-circle distance in degrees. */
function arcDeg(a: Pt, b: Pt): number {
  const h = Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / RAD
}
const KM_PER_DEG = (EARTH_KM * Math.PI) / 180

/** Length of a segment in degrees, measured the way it is drawn (straight in lon/lat). */
const flatDeg = (a: Pt, b: Pt) => Math.hypot((b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD), b[1] - a[1])

/** Adds points so no segment is longer than maxDeg. */
function densify(line: Pt[], maxDeg: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]
    const b = line[i + 1]
    out.push(a)
    const pieces = Math.ceil(flatDeg(a, b) / maxDeg)
    for (let k = 1; k < pieces; k++) out.push([a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces])
  }
  if (line.length) out.push(line[line.length - 1])
  return out
}

function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const inPoly = (lon: number, lat: number, poly: Poly) => inRing(lon, lat, poly[0]) && !poly.slice(1).some((ring) => inRing(lon, lat, ring))

/** Distance in km from a point to the nearest edge of a polygon (flat around the point). */
function edgeKm(lon: number, lat: number, poly: Poly): number {
  const kx = KM_PER_DEG * Math.cos(lat * RAD)
  let best = Infinity
  for (const ring of poly)
    for (let i = 0; i < ring.length - 1; i++) {
      const ax = (ring[i][0] - lon) * kx
      const ay = (ring[i][1] - lat) * KM_PER_DEG
      const dx = (ring[i + 1][0] - lon) * kx - ax
      const dy = (ring[i + 1][1] - lat) * KM_PER_DEG - ay
      const len2 = dx * dx + dy * dy
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2))
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
    }
  return best
}

/**
 * A label point on the mainland: its centroid when that sits well inside the shape, otherwise the
 * point nearest to the centroid that is at least 60% as far from the edge as the innermost point
 * (Norway's centroid is next to the Swedish border, Italy's is near the coast).
 */
function labelPoint(main: Poly): Pt {
  const centroid = centroidOf(main)
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [lon, lat] of main[0]) {
    w = Math.min(w, lon)
    e = Math.max(e, lon)
    s = Math.min(s, lat)
    n = Math.max(n, lat)
  }
  const points: { lon: number; lat: number; km: number }[] = []
  const STEPS = 64
  for (let i = 0; i <= STEPS; i++)
    for (let j = 0; j <= STEPS; j++) {
      const lon = w + ((e - w) * i) / STEPS
      const lat = s + ((n - s) * j) / STEPS
      if (inPoly(lon, lat, main)) points.push({ lon, lat, km: edgeKm(lon, lat, main) })
    }
  if (!points.length) return centroid
  const deepest = Math.max(...points.map((p) => p.km))
  if (inPoly(centroid[0], centroid[1], main) && edgeKm(centroid[0], centroid[1], main) >= 0.6 * deepest) return centroid
  const kx = Math.cos(centroid[1] * RAD)
  const from = (p: { lon: number; lat: number }) => Math.hypot((p.lon - centroid[0]) * kx, p.lat - centroid[1])
  const best = points.filter((p) => p.km >= 0.6 * deepest).reduce((a, b) => (from(b) < from(a) ? b : a))
  return [best.lon, best.lat]
}

/** The rule in the comment at HOP_KM. Biggest polygon first in `kept`. */
function homeRegion(polys: Poly[]): { kept: Poly[]; dropped: Poly[] } {
  const sorted = [...polys].sort((a, b) => areaKm2(b) - areaKm2(a))
  const kept = [sorted[0]]
  let rest = sorted.slice(1)
  const near = (a: Poly, b: Poly) => {
    for (const p of a[0]) for (const q of b[0]) if (arcDeg(p, q) * KM_PER_DEG <= HOP_KM) return true
    return false
  }
  for (let grew = true; grew; ) {
    grew = false
    const still: Poly[] = []
    for (const poly of rest) {
      if (kept.some((k) => near(poly, k))) {
        kept.push(poly)
        grew = true
      } else still.push(poly)
    }
    rest = still
  }
  return { kept, dropped: rest }
}

/**
 * One polygon -> triangles, flat in lon/lat, then refined until no edge is longer than maxDeg.
 * earcut only joins boundary points, so a big country gets triangles hundreds of kilometres long;
 * each long edge is split at its midpoint by a rule that looks at the edge alone, so two triangles
 * that share an edge always split it at the same point and no crack opens.
 * The boundary points come first in `points`, ring after ring: the engine reuses them for hit testing.
 */
function triangulate(poly: Poly, maxDeg: number): { points: Pt[]; rings: [number, number][]; triangles: number[] } {
  const points: Pt[] = []
  const flat: number[] = []
  const holes: number[] = []
  const rings: [number, number][] = []
  poly.forEach((ring, index) => {
    const dense = densify(ring, maxDeg)
    dense.pop() // earcut wants open rings
    if (dense.length < 3) return
    if (index > 0) holes.push(points.length)
    rings.push([points.length, dense.length])
    for (const p of dense) {
      points.push(p)
      flat.push(p[0], p[1])
    }
  })
  let triangles = earcut(flat, holes, 2)
  const midpoints = new Map<number, number>()
  const long = (a: number, b: number) => flatDeg(points[a], points[b]) > maxDeg
  const mid = (a: number, b: number) => {
    const key = a < b ? a * 67108864 + b : b * 67108864 + a
    let m = midpoints.get(key)
    if (m === undefined) {
      m = points.length
      points.push([(points[a][0] + points[b][0]) / 2, (points[a][1] + points[b][1]) / 2])
      midpoints.set(key, m)
    }
    return m
  }
  for (let pass = 0; pass < 24; pass++) {
    const next: number[] = []
    let changed = false
    for (let i = 0; i < triangles.length; i += 3) {
      let a = triangles[i]
      let b = triangles[i + 1]
      let c = triangles[i + 2]
      let ab = long(a, b)
      let bc = long(b, c)
      let ca = long(c, a)
      const count = Number(ab) + Number(bc) + Number(ca)
      if (count === 0) {
        next.push(a, b, c)
        continue
      }
      changed = true
      if (count === 3) {
        const mab = mid(a, b)
        const mbc = mid(b, c)
        const mca = mid(c, a)
        next.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca)
        continue
      }
      // Turn the triangle until the pattern is "ab" or "ab + bc".
      while (!(ab && (count === 1 || bc))) {
        ;[a, b, c] = [b, c, a]
        ;[ab, bc, ca] = [bc, ca, ab]
      }
      const mab = mid(a, b)
      if (count === 1) next.push(a, mab, c, mab, b, c)
      else {
        const mbc = mid(b, c)
        next.push(mab, b, mbc, a, mab, mbc, a, mbc, c)
      }
    }
    triangles = next
    if (!changed) break
  }
  return { points, rings, triangles }
}

// ---------- read ----------

const world = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8')) as Topology
const countries = world.objects.countries as GeometryCollection
const geometryOf = (id: string) => countries.geometries.find((g) => g.id === id)

const say = (line = '') => console.log(line)

// ---------- the places ----------

type Baked = {
  place: Place
  kept: Poly[]
  dropped: Poly[]
  km2: number
  px2: number
  draw: 'shape' | 'symbol'
  label: Pt
  turn: Pt
  tag: { at: Pt; side: 'left' | 'right'; stem: number }
  box: [number, number, number, number]
  mesh?: { points: Pt[]; rings: [number, number][]; triangles: number[] }
}

const PX_PER_KM = pxPerRad(REFERENCE) / EARTH_KM

/** The polygons of one shape of the world file, as [lon, lat] rings. */
const polysOf = (geometry: unknown): Poly[] =>
  asPolys((feature(world, geometry as GeometryObject) as unknown as { geometry: { type: string; coordinates: unknown } }).geometry)

const baked: Baked[] = places.map((place) => {
  const geometry = geometryOf(place.id)
  if (!geometry) throw new Error(`${place.name} (${place.id}) is not a shape in world-atlas/countries-50m.json`)
  const { kept, dropped } = homeRegion(polysOf(geometry))
  const km2 = kept.reduce((sum, poly) => sum + areaKm2(poly), 0)
  const px2 = km2 * PX_PER_KM ** 2
  const draw = px2 < SYMBOL_BELOW_PX2 ? 'symbol' : 'shape'
  const round2 = (p: Pt): Pt => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]
  const label = round2(draw === 'symbol' ? centroidOf(kept[0]) : labelPoint(kept[0]))
  const turn: Pt = place.status === 'home' ? [homeCity.at[0], homeCity.at[1]] : label
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const poly of kept)
    for (const [lon, lat] of poly[0]) {
      w = Math.min(w, lon)
      e = Math.max(e, lon)
      s = Math.min(s, lat)
      n = Math.max(n, lat)
    }
  if (e - w > 180) throw new Error(`${place.name}: its home region crosses the antimeridian, which the bake does not handle yet`)
  return { place, kept, dropped, km2, px2, draw, label, turn, tag: { at: label, side: 'right', stem: 14 }, box: [w, s, e, n] }
})

// Taiwan must not be drawn as part of China (see HOP_KM).
{
  const taiwan = geometryOf('158')
  const china = baked.find((b) => b.place.id === '156')
  if (china && taiwan) {
    const island = polysOf(taiwan)
    for (const poly of china.kept) {
      const [lon, lat] = centroidOf(poly)
      if (island.some((t) => inPoly(lon, lat, t))) throw new Error('A polygon of China lies on Taiwan. Natural Earth has changed: look at the rule at HOP_KM.')
    }
  } else if (china && !taiwan) throw new Error('Taiwan (158) is no longer its own shape in world-atlas: check that it is not drawn as part of China.')
}

const shapes = baked.filter((b) => b.draw === 'shape')
const symbols = baked.filter((b) => b.draw === 'symbol')
const shapeIds = new Set(shapes.map((b) => b.place.id))

for (const b of shapes) {
  const mesh = { points: [] as Pt[], rings: [] as [number, number][], triangles: [] as number[] }
  for (const poly of b.kept) {
    const part = triangulate(poly, MAX_EDGE_DEG)
    const base = mesh.points.length
    mesh.points.push(...part.points)
    for (const [start, count] of part.rings) mesh.rings.push([base + start, count])
    for (const index of part.triangles) mesh.triangles.push(base + index)
  }
  if (mesh.points.length > 32767) throw new Error(`${b.place.name}: ${mesh.points.length} points, more than one place can hold (32,767)`)
  b.mesh = mesh
}

// Where the tag stands. Judged in the view the globe turns to when the place is marked, on the
// reference globe: the stem stands on the place's north edge and the plate opens to one side above
// it. Every spot along the north edge is tried with every stem length; among those whose stem and
// plate touch no part of the place, the one nearest to the label point with the shortest stem wins.
{
  const STEMS = [14, 22, 32, 44]
  const PLATE_H = 24
  const CHAR = 7.9 // Departure Mono at 12 px with 0.08em tracking
  for (const b of baked) {
    if (b.draw === 'symbol') continue
    const yaw = -b.turn[0] * RAD
    const pitch = b.turn[1] * RAD
    const at = (p: Pt) => project(p[0], p[1], yaw, pitch, REFERENCE)
    const cloud = b.kept.flatMap((poly) => densify(poly[0], 0.1)).map(at)
    const plateW = (b.place.iso.length + 1 + b.place.name.length) * CHAR + 16
    const main = b.kept[0][0]
    /** The mainland's north edge at a longitude, or null where the mainland does not reach. */
    const northAt = (lon: number): Pt | null => {
      let top = -Infinity
      for (let i = 0; i < main.length - 1; i++) {
        const p = main[i]
        const q = main[i + 1]
        if (p[0] > lon !== q[0] > lon) top = Math.max(top, p[1] + ((lon - p[0]) * (q[1] - p[1])) / (q[0] - p[0]))
      }
      return Number.isFinite(top) ? [lon, top] : null
    }
    const free = (ax: number, ay: number, stem: number, side: 'left' | 'right') => {
      const x0 = side === 'right' ? ax - 2 : ax - plateW - 2
      const x1 = side === 'right' ? ax + plateW + 2 : ax + 2
      for (const [x, y] of cloud) {
        if (x > x0 && x < x1 && y > ay - stem - PLATE_H - 2 && y < ay - stem + 2) return false // under the plate
        if (Math.abs(x - ax) < 2 && y < ay - 1.5 && y > ay - stem) return false // under the stem
      }
      return true
    }
    const [lx] = at(b.label)
    let best: { at: Pt; side: 'left' | 'right'; stem: number; cost: number } | null = null
    const STEPS = 48
    for (let i = 0; i <= STEPS; i++) {
      const anchor = northAt(b.box[0] + ((b.box[2] - b.box[0]) * (i + 0.5)) / (STEPS + 1))
      if (!anchor) continue
      const [ax, ay] = at(anchor)
      for (const stem of STEMS)
        for (const side of ['right', 'left'] as const) {
          const cost = Math.abs(ax - lx) + 2.5 * (stem - STEMS[0]) + (side === 'left' ? 1 : 0)
          if ((!best || cost < best.cost) && free(ax, ay, stem, side)) best = { at: anchor, side, stem, cost }
        }
    }
    // Nothing free (it has not happened): the northernmost point of everything, where nothing can be above.
    const top = b.kept.flatMap((poly) => poly[0]).reduce((a, p) => (p[1] > a[1] ? p : a))
    const chosen = best ?? { at: top, side: 'right' as const, stem: STEMS[0] }
    b.tag = { at: [Math.round(chosen.at[0] * 1000) / 1000, Math.round(chosen.at[1] * 1000) / 1000], side: chosen.side, stem: chosen.stem }
  }
}

// Symbols that would sit on top of each other become partners; the one to the west opens its tag to the left.
const partnerOf = new Map<Baked, Baked>()
for (const a of symbols) {
  let best: Baked | null = null
  for (const b of symbols) if (b !== a && arcDeg(a.label, b.label) < PARTNER_DEG && (!best || arcDeg(a.label, b.label) < arcDeg(a.label, best.label))) best = b
  if (best) {
    partnerOf.set(a, best)
    a.tag = { at: a.label, side: a.label[0] < best.label[0] ? 'left' : 'right', stem: 14 }
  }
}

// Borders between two places that are both drawn: the paper hairlines.
const inner = (
  mesh(world, countries, (a, b) => a !== b && shapeIds.has(String(a.id)) && shapeIds.has(String(b.id))).coordinates as Pt[][]
).map((line) => densify(line, MAX_LINE_DEG))

// ---------- the land ----------

// Every country merged: all land, no borders inside, and its coast is exactly the coast of the visited shapes.
const allLand = merge(world, countries.geometries as never[]).coordinates as Poly[]

// How far is a point from the nearest visited place? Brute force against a sample of their outlines.
const samples: number[][] = []
{
  const all = baked.flatMap((b) => b.kept.flatMap((poly) => poly[0]))
  const step = Math.max(1, Math.floor(all.length / 4000))
  for (let i = 0; i < all.length; i += step) samples.push(toSphere(all[i][0], all[i][1]) as number[])
}
function nearestVisitedDeg(p: Pt): number {
  const [x, y, z] = toSphere(p[0], p[1]) as number[]
  let best = -1
  for (const s of samples) {
    const dot = x * s[0] + y * s[1] + z * s[2]
    if (dot > best) best = dot
  }
  return Math.acos(Math.min(1, best)) / RAD
}
const farness = (deg: number) => Math.max(0, Math.min(1, (deg - NEAR_DEG) / (FAR_DEG - NEAR_DEG)))

/** Douglas-Peucker on the sphere with a tolerance per point (0 = keep). Returns a closed ring or null. */
function simplify(ring: Ring, far: number[]): Ring | null {
  const n = ring.length - 1
  const unit = ring.slice(0, n).map((p) => toSphere(p[0], p[1]) as number[])
  const tol = far.slice(0, n).map((f) => f * TOL_FAR_DEG * RAD)
  const keep = tol.map((t) => t === 0)
  if (!keep.includes(true)) {
    let farthest = 0
    let most = -1
    for (let i = 1; i < n; i++) {
      const d = Math.hypot(unit[i][0] - unit[0][0], unit[i][1] - unit[0][1], unit[i][2] - unit[0][2])
      if (d > most) {
        most = d
        farthest = i
      }
    }
    keep[0] = keep[farthest] = true
  }
  const deviation = (k: number, a: number, b: number) => {
    const A = unit[a]
    const B = unit[b]
    const P = unit[k]
    const dx = B[0] - A[0]
    const dy = B[1] - A[1]
    const dz = B[2] - A[2]
    const len2 = dx * dx + dy * dy + dz * dz
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy + (P[2] - A[2]) * dz) / len2))
    return Math.hypot(P[0] - A[0] - t * dx, P[1] - A[1] - t * dy, P[2] - A[2] - t * dz)
  }
  const first = keep.indexOf(true)
  const anchors: number[] = []
  for (let i = 0; i < n; i++) if (keep[(first + i) % n]) anchors.push(first + i)
  anchors.push(first + n)
  for (let r = 0; r < anchors.length - 1; r++) {
    const stack: [number, number][] = [[anchors[r], anchors[r + 1]]]
    while (stack.length) {
      const [a, b] = stack.pop()!
      let worst = -1
      let ratio = 1
      for (let k = a + 1; k < b; k++) {
        const here = deviation(k % n, a % n, b % n) / tol[k % n]
        if (here > ratio) {
          ratio = here
          worst = k
        }
      }
      if (worst < 0) continue
      keep[worst % n] = true
      stack.push([a, worst], [worst, b])
    }
  }
  const out = ring.slice(0, n).filter((_, i) => keep[i])
  if (out.length < 3) return null
  out.push([out[0][0], out[0][1]])
  return out
}

let landBefore = 0
const land: Poly[] = []
for (const poly of allLand) {
  const rings: Ring[] = []
  for (let r = 0; r < poly.length; r++) {
    const ring = poly[r]
    landBefore += ring.length
    const far = ring.map((p) => farness(nearestVisitedDeg(p)))
    const least = Math.min(...far)
    const small = least > 0 && areaKm2([ring]) < least * AREA_FAR_KM2
    const simple = small ? null : simplify(ring, far)
    if (simple) rings.push(simple)
    else if (r === 0) break // no outer ring, so no holes either
  }
  if (rings.length) land.push(rings)
}

// Cutting the land into squares.
//
// The land is not triangulated at all. The engine fills it with the oldest trick there is: draw each
// outline as a fan of triangles into the stencil buffer, flipping a bit per pixel, and what is covered
// an odd number of times is inside. That is only right when a fan is small against the globe (its flat
// triangles then lie on the surface), so every outline is first cut along a CELL degree grid. A square
// that is all land comes out as its four corners. An edge keeps a flag: 1 for coast, 0 for a cut.

type V = [lon: number, lat: number, coast: number] // coast: the edge that LEAVES this point

function clipHalf(poly: V[], axis: 0 | 1, value: number, keepLow: boolean): V[] {
  const out: V[] = []
  const other = axis === 0 ? 1 : 0
  const inside = (p: V) => (keepLow ? p[axis] <= value : p[axis] >= value)
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const ina = inside(a)
    const inb = inside(b)
    if (ina) out.push(a)
    if (ina !== inb) {
      const cut: V = [0, 0, ina ? 0 : a[2]]
      cut[axis] = value
      cut[other] = a[other] + ((b[other] - a[other]) * (value - a[axis])) / (b[axis] - a[axis])
      out.push(cut)
    }
  }
  return out
}

/** Longitudes made continuous (they may leave -180..180). turns: 0 for a normal ring, +-1 around a pole. */
function unwrap(ring: Ring): { ring: Ring; turns: number } {
  let shift = 0
  const out: Ring = [[ring[0][0], ring[0][1]]]
  for (let i = 1; i < ring.length; i++) {
    const step = ring[i][0] - ring[i - 1][0]
    if (step > 180) shift -= 360
    else if (step < -180) shift += 360
    out.push([ring[i][0] + shift, ring[i][1]])
  }
  return { ring: out, turns: Math.round(shift / 360) }
}

/** Is a point on the antimeridian (lon 180 or -180, whatever turn it is written in)? */
const onSeam = (p: Pt) => Math.abs(((((p[0] + 180) % 360) + 360) % 360) - 180) >= 179.99

/** A closed ring -> an open list of points with coast flags, ready to cut. Handles the antimeridian and Antarctica. */
function forCutting(ring: Ring): V[] {
  const { ring: flat, turns } = unwrap(ring)
  if (turns === 0) {
    // Natural Earth cuts Russia and Fiji along lon 180: those edges are not coast.
    return flat.slice(0, -1).map((p, i) => [p[0], p[1], onSeam(p) && onSeam(flat[i + 1]) ? 0 : 1])
  }
  // Around a pole (Antarctica): the ring never closes in lon/lat. Start it at its jump, then walk
  // down to the pole and back along the antimeridian. Those three edges are not coast.
  const open = ring.slice(0, -1)
  const jump = open.findIndex((p, i) => Math.abs(open[(i + 1) % open.length][0] - p[0]) > 180)
  const turned = [...open.slice(jump + 1), ...open.slice(0, jump + 1)]
  if (turned.some((p, i) => i > 0 && Math.abs(p[0] - turned[i - 1][0]) > 180)) throw new Error('a polar ring with more than one jump is not handled')
  const pole = turned[0][1] < 0 ? -90 : 90
  const out: V[] = turned.map((p, i) => [p[0], p[1], i === turned.length - 1 ? 0 : 1])
  out.push([turned[turned.length - 1][0], pole, 0], [turned[0][0], pole, 0])
  return out
}

const q = (deg: number) => Math.round(deg * QUANT)

const landCount: number[] = []
const landXY: number[] = []
const landCoast: number[] = []
let fullCells = 0
for (const poly of land)
  for (const ring of poly) {
    const points = forCutting(ring)
    let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const p of points) {
      w = Math.min(w, p[0])
      e = Math.max(e, p[0])
      s = Math.min(s, p[1])
      n = Math.max(n, p[1])
    }
    for (let row = Math.floor(s / CELL); row * CELL < n; row++) {
      const band = clipHalf(clipHalf(points, 1, row * CELL, false), 1, (row + 1) * CELL, true)
      if (band.length < 3) continue
      for (let col = Math.floor(w / CELL); col * CELL < e; col++) {
        const piece = clipHalf(clipHalf(band, 0, col * CELL, false), 0, (col + 1) * CELL, true)
        if (piece.length < 3) continue
        // Back into -180..180, as whole numbers, so that equal points are exactly equal.
        const shift = col * CELL >= 180 ? -360 : (col + 1) * CELL <= -180 ? 360 : 0
        let clean: V[] = piece.map((p) => [q(p[0] + shift), q(p[1]), p[2]])
        // Drop zero-length edges, then cuts that run out and straight back.
        for (let changed = true; changed && clean.length >= 3; ) {
          changed = false
          const next: V[] = []
          for (let i = 0; i < clean.length; i++) {
            const here = clean[i]
            const after = clean[(i + 1) % clean.length]
            if (here[0] === after[0] && here[1] === after[1]) {
              changed = true
              continue
            }
            next.push(here)
          }
          clean = next
          for (let i = 0; i < clean.length && clean.length >= 3; i++) {
            const a = clean[i]
            const b = clean[(i + 1) % clean.length]
            const c = clean[(i + 2) % clean.length]
            if (a[0] === c[0] && a[1] === c[1] && a[2] === 0 && b[2] === 0) {
              a[2] = c[2]
              const drop = new Set([b, c])
              clean = clean.filter((p) => !drop.has(p))
              changed = true
              i = -1
            }
          }
        }
        if (clean.length < 3) continue
        if (clean.length === 4 && clean.every((p) => p[2] === 0)) fullCells++
        if (clean.length > 65535) throw new Error('a piece of land has more than 65,535 points')
        landCount.push(clean.length)
        for (const p of clean) {
          landXY.push(p[0], p[1])
          landCoast.push(p[2])
        }
      }
    }
  }

// ---------- the graticule ----------

const grid: Pt[][] = []
for (let lon = -180; lon < 180; lon += 10) {
  // Meridians stop at 80 so they do not pile up at the poles; every ninth runs through.
  const top = lon % 90 === 0 ? 90 : 80
  const line: Pt[] = []
  for (let lat = -top; lat <= top; lat += MAX_LINE_DEG) line.push([lon, lat])
  grid.push(line)
}
for (let lat = -80; lat <= 80; lat += 10) {
  const line: Pt[] = []
  for (let lon = -180; lon <= 180; lon += MAX_LINE_DEG) line.push([lon, lat])
  grid.push(line)
}

// ---------- pack ----------

const sections: { name: keyof AtlasSections; bytes: Uint8Array; count: number }[] = []
const u16 = (values: number[]) => new Uint8Array(new Uint16Array(values).buffer)
const bits = (flags: number[]) => {
  const out = new Uint8Array(Math.ceil(flags.length / 8))
  flags.forEach((flag, i) => {
    if (flag) out[i >> 3] |= 1 << (i & 7)
  })
  return out
}
const lines = (name: 'border' | 'grid', set: Pt[][]) => {
  sections.push({ name: `${name}Count`, bytes: u16(set.map((line) => line.length)), count: set.length })
  const xy = set.flatMap((line) => line.flatMap((p) => [q(p[0]), q(p[1])]))
  sections.push({ name: `${name}XY`, bytes: packInt16(xy, 2), count: xy.length })
}

sections.push({ name: 'landCount', bytes: u16(landCount), count: landCount.length })
sections.push({ name: 'landXY', bytes: packInt16(landXY, 2), count: landXY.length })
sections.push({ name: 'landCoast', bytes: bits(landCoast), count: landCoast.length })

const fillXY: number[] = []
const fillIndex: number[] = []
const headerPlaces: AtlasPlace[] = baked.map((b) => {
  const out: AtlasPlace = {
    iso: b.place.iso,
    name: b.place.name,
    status: b.place.status,
    draw: b.draw,
    label: b.label,
    turn: b.turn,
    tag: b.tag,
    box: b.box.map((v) => Math.round(v * 1000) / 1000) as [number, number, number, number],
  }
  if (b.mesh) {
    out.vertices = [fillXY.length / 2, b.mesh.points.length]
    out.indices = [fillIndex.length, b.mesh.triangles.length]
    out.rings = b.mesh.rings
    for (const p of b.mesh.points) fillXY.push(q(p[0]), q(p[1]))
    fillIndex.push(...b.mesh.triangles)
  }
  const partner = partnerOf.get(b)
  if (partner) out.partner = baked.indexOf(partner)
  return out
})
sections.push({ name: 'fillXY', bytes: packInt16(fillXY, 2), count: fillXY.length })
sections.push({ name: 'fillIndex', bytes: packInt16(fillIndex, 1), count: fillIndex.length })
lines('border', inner)
lines('grid', grid)

const hash = travelHash()
const table = {} as AtlasSections
let offset = 0
for (const section of sections) {
  table[section.name] = [offset, section.bytes.length, section.count]
  offset += section.bytes.length
}
const header: AtlasHeader = {
  version: VERSION,
  hash,
  camera: { distance: CAMERA.distance, limb: CAMERA.limb, view: [CAMERA.view[0], CAMERA.view[1]] },
  places: headerPlaces,
  sections: table,
}
const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
const lead = Buffer.alloc(12)
lead.write(MAGIC, 0, 'latin1')
lead.writeUInt32LE(VERSION, 4)
lead.writeUInt32LE(headerBytes.length, 8)
const raw = Buffer.concat([lead, headerBytes, ...sections.map((section) => section.bytes)])
const zipped = gzipSync(raw, { level: 9 })

// ---------- the still ----------
//
// The opening view as an SVG, drawn by d3-geo through the same camera as the live globe (a point is
// projected both ways below and the bake stops if they differ). Strokes are in CSS pixels whatever the
// size (non-scaling), like the lines of the live globe.

const BOX = 10000 // whole numbers in a 10,000 box: a step is 0.07 px on the reference globe
const projection = geoProjection((lambda, phi) => {
  const c = Math.cos(phi)
  const w = CAMERA.distance - c * Math.cos(lambda)
  return [(c * Math.sin(lambda)) / w, Math.sin(phi) / w]
})
  .rotate([-CAMERA.view[0], -CAMERA.view[1]])
  .clipAngle(CAP_DEG)
  .scale((BOX / 2) * FOCAL)
  .translate([BOX / 2, BOX / 2])
  .precision(0.5)

const VIEW_YAW = -CAMERA.view[0] * RAD
const VIEW_PITCH = CAMERA.view[1] * RAD
for (const probe of [homeCity.at, [-9, 38.7], [24, 60], [10, 50]] as Pt[]) {
  const mine = project(probe[0], probe[1], VIEW_YAW, VIEW_PITCH, BOX)
  const theirs = projection(probe)
  if (!theirs || Math.hypot(mine[0] - theirs[0], mine[1] - theirs[1]) > 0.01) throw new Error(`The still and the engine disagree about where ${probe} is: ${mine} against ${theirs}`)
}

/** Draws a d3 path as SVG path data in whole numbers, relative moves, leaving out points nearer than `skip`. */
function pathData(object: GeoPermissibleObjects, skip: number): string {
  let d = ''
  let x = 0
  let y = 0
  let open = false
  const context: GeoContext = {
    beginPath() {},
    moveTo(px, py) {
      x = Math.round(px)
      y = Math.round(py)
      d += `M${x} ${y}`
      open = true
    },
    lineTo(px, py) {
      const nx = Math.round(px)
      const ny = Math.round(py)
      if (Math.abs(nx - x) < skip && Math.abs(ny - y) < skip) return
      const dx = nx - x
      const dy = ny - y
      d += `${open ? 'l' : ' '}${dx}${dy < 0 ? '' : ' '}${dy}`
      open = false
      x = nx
      y = ny
    },
    closePath() {
      d += 'z'
      open = true
    },
    arc() {},
  }
  geoPath(projection, context)(object)
  // A subpath that lost every line is only a move: take those out.
  return d.replace(/M-?\d+ -?\d+(?=M|$)/g, '').replace(/M-?\d+ -?\d+z/g, '')
}

/**
 * d3 reads a ring by its direction: clockwise is the land inside it, the other way round is everything
 * but that. The merged land comes out of topojson in either direction, so each ring is turned here:
 * outer rings to the small side, holes to the large one.
 */
const wound = (polys: Poly[]): Poly[] =>
  polys.map((poly) =>
    poly.map((ring, index) => {
      const large = geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI
      return large === index > 0 ? ring : [...ring].reverse()
    }),
  )
const multiPolygon = (polys: Poly[]): GeoPermissibleObjects => ({ type: 'MultiPolygon', coordinates: wound(polys) })
const multiLine = (set: Pt[][]): GeoPermissibleObjects => ({ type: 'MultiLineString', coordinates: set })

/** The coast as lines: the land's rings without the edges along the antimeridian. */
const coastLines: Pt[][] = []
for (const poly of land)
  for (const ring of poly) {
    let run: Pt[] = []
    for (let i = 0; i < ring.length - 1; i++) {
      const jump = Math.abs(ring[i + 1][0] - ring[i][0]) > 180
      if ((onSeam(ring[i]) && onSeam(ring[i + 1])) || jump) {
        if (run.length > 1) coastLines.push(run)
        run = []
      } else {
        if (!run.length) run.push(ring[i])
        run.push(ring[i + 1])
      }
    }
    if (run.length > 1) coastLines.push(run)
  }

const homeShapes = shapes.filter((b) => b.place.status === 'home').flatMap((b) => b.kept)
const visitedShapes = shapes.filter((b) => b.place.status !== 'home').flatMap((b) => b.kept)

const symbolSvg = symbols
  .map((b) => {
    const at = project(b.label[0], b.label[1], VIEW_YAW, VIEW_PITCH, BOX)
    const left = nearLimb(at[2]) // near the limb a symbol fades and shrinks, as on the live globe
    if (left <= 0) return ''
    const full = BOX * SYMBOL.share
    const size = full * (LIMB_FADE.small + (1 - LIMB_FADE.small) * left)
    const partner = partnerOf.get(b)
    if (partner) {
      const other = project(partner.label[0], partner.label[1], VIEW_YAW, VIEW_PITCH, BOX)
      const [dx, dy] = nudge(at[0], at[1], other[0], other[1], full * SYMBOL.gap)
      at[0] += dx
      at[1] += dy
    }
    const t = size / 6
    const cx = Math.round(at[0])
    const cy = Math.round(at[1])
    return `<g${left < 1 ? ` opacity="${left.toFixed(2)}"` : ''}><circle cx="${cx}" cy="${cy}" r="${Math.round(size / 2 + t)}" fill="${PAPER}"/><circle cx="${cx}" cy="${cy}" r="${Math.round(size / 2 - t / 2)}" fill="${PAPER}" stroke="${INK}" stroke-width="${Math.round(t)}"/><circle cx="${cx}" cy="${cy}" r="${Math.round(t)}" fill="${INK}"/></g>`
  })
  .join('')

const still = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}" fill="none" stroke-linejoin="round">`,
  `<style>path,.e{vector-effect:non-scaling-stroke}.b{stroke-width:1px}@media (max-width:519.98px){.b{stroke-width:.75px}}</style>`,
  `<path stroke="${INK}" stroke-opacity=".14" d="${pathData(multiLine(grid), 6)}"/>`,
  `<path fill="${INK}" fill-opacity=".06" fill-rule="evenodd" d="${pathData(multiPolygon(land), 5)}"/>`,
  `<path fill="${INK}" fill-rule="evenodd" d="${pathData(multiPolygon(visitedShapes), 2)}"/>`,
  `<path fill="${ORANGE}" fill-rule="evenodd" d="${pathData(multiPolygon(homeShapes), 2)}"/>`,
  `<path stroke="${INK}" stroke-opacity=".55" d="${pathData(multiLine(coastLines), 2)}"/>`,
  `<path class="b" stroke="${PAPER}" d="${pathData(multiLine(inner), 2)}"/>`,
  `<circle class="e" cx="${BOX / 2}" cy="${BOX / 2}" r="${(BOX / 2) * CAMERA.limb}" stroke="${INK}"/>`,
  symbolSvg,
  `</svg>`,
].join('')

// ---------- write ----------

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'atlas.bin'), zipped)
writeFileSync(join(OUT, 'still.svg'), still)
writeFileSync(
  join(ROOT, 'src/components/globe/points.ts'),
  [
    '// Written by `npm run globe` (scripts/globe.ts). Do not edit: change src/content/travel.ts and run it again.',
    '// What the list needs from the map without loading it: where each place is, and which are too small to draw.',
    '',
    '/** travelHash() of the list these were baked from. */',
    `export const BAKED_HASH = '${hash}'`,
    '',
    '/** The label point of every place, [lon, lat]: the list measures its kilometres to it. */',
    'export const LABEL_POINTS: Readonly<Record<string, readonly [number, number]>> = {',
    ...baked.map((b) => `  ${b.place.iso}: [${b.label[0]}, ${b.label[1]}],`),
    '}',
    '',
    '/** Places too small to draw: the globe shows a town symbol for them. */',
    `export const SYMBOL_PLACES: readonly string[] = [${symbols.map((b) => `'${b.place.iso}'`).join(', ')}]`,
    '',
  ].join('\n'),
)

// ---------- report ----------

const gz = (bytes: Uint8Array | string) => gzipSync(bytes, { level: 9 }).length
const row = (label: string, rawBytes: number, zip: number, note = '') =>
  `${label.padEnd(30)} ${rawBytes.toLocaleString('en-US').padStart(10)} ${zip.toLocaleString('en-US').padStart(10)}  ${note}`

say(`Globe baked from ${places.length} places, hash ${hash}`)
say()
say('place                  km2      px2  draw    kept dropped  points triangles  label point       tag')
for (const b of baked) {
  say(
    `${b.place.name.padEnd(16)} ${Math.round(b.km2).toLocaleString('en-US').padStart(9)} ${b.px2.toFixed(1).padStart(8)}  ${b.draw.padEnd(6)} ${String(b.kept.length).padStart(5)} ${String(b.dropped.length).padStart(7)} ${String(b.mesh?.points.length ?? 0).padStart(7)} ${String((b.mesh?.triangles.length ?? 0) / 3).padStart(9)}  ${`[${b.label}]`.padEnd(17)} ${b.draw === 'symbol' ? `symbol, ${b.tag.side}${partnerOf.has(b) ? `, pushed apart from ${partnerOf.get(b)!.place.name}` : ''}` : `[${b.tag.at}] ${b.tag.side}, stem ${b.tag.stem}`}`,
  )
  if (b.dropped.length)
    say(`${''.padEnd(16)} dropped (lon, lat): ${b.dropped.map((poly) => `(${centroidOf(poly).map((v) => v.toFixed(1))})`).join(' ')}`)
}
say()
say(`A shape is drawn from ${SYMBOL_BELOW_PX2} px2 on a ${REFERENCE} px globe (${Math.round(SYMBOL_BELOW_PX2 / PX_PER_KM ** 2).toLocaleString('en-US')} km2); below that a place gets the symbol.`)
say(`Land: ${landBefore.toLocaleString('en-US')} points at 1:50m, ${land.reduce((n, poly) => n + poly.reduce((m, ring) => m + ring.length, 0), 0).toLocaleString('en-US')} after thinning beyond ${NEAR_DEG} degrees; ${landCount.length.toLocaleString('en-US')} pieces (${fullCells.toLocaleString('en-US')} of them whole ${CELL} degree squares), ${(landXY.length / 2).toLocaleString('en-US')} points, ${landCoast.filter(Boolean).length.toLocaleString('en-US')} coast segments.`)
say(`Visited shapes: ${shapes.length}, ${(fillXY.length / 2).toLocaleString('en-US')} points, ${(fillIndex.length / 3).toLocaleString('en-US')} triangles. Inner borders: ${inner.length} lines, ${inner.reduce((n, line) => n + line.length - 1, 0).toLocaleString('en-US')} segments. Graticule: ${grid.reduce((n, line) => n + line.length - 1, 0).toLocaleString('en-US')} segments.`)
say()
say(`${'part'.padEnd(30)} ${'raw B'.padStart(10)} ${'gzip B'.padStart(10)}`)
say(row('header (JSON)', headerBytes.length + 12, gz(headerBytes)))
for (const section of sections) say(row(`  ${section.name}`, section.bytes.length, gz(section.bytes), `${section.count.toLocaleString('en-US')} values`))
say(row('atlas.bin', raw.length, zipped.length, 'stored gzipped: this is what is fetched'))
say(row('still.svg', Buffer.byteLength(still), gz(still)))
say(row('total', raw.length + Buffer.byteLength(still), zipped.length + gz(still), 'budget: about 200,000 gzip'))
