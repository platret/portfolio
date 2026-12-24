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
import { geoArea, geoCentroid, geoContains, geoPath, geoProjection } from 'd3-geo'
import type { GeoContext, GeoPermissibleObjects } from 'd3-geo'
import earcut from 'earcut'
import { feature, merge, mesh } from 'topojson-client'
import type { GeometryCollection, GeometryObject, Topology } from 'topojson-specification'
import { homeCity, places, travelHash } from '../src/content/travel.ts'
import type { Place } from '../src/content/travel.ts'
import { CAMERA, CAP_DEG, CELL, FOCAL, HORIZON as HORIZON_Z, LIMB_FADE, MAGIC, QUANT, SYMBOL, TAG_STEMS, VERSION, packInt16, pxPerRad, symbolSize } from '../src/components/globe/format.ts'
import type { AtlasHeader, AtlasPlace, AtlasSections, AtlasSpot, AtlasTag } from '../src/components/globe/format.ts'
import { RAD, fromScreen, nearLimb, nudge, project, toSphere } from '../src/components/globe/view.ts'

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
 * Svalbard, Bonaire). A place is drawn as its HOME REGION: the mainland (its largest polygon), every
 * other part that lies on the same piece of land as the mainland, and every polygon that can be
 * reached from those in hops of at most HOP_KM between coasts. The rule is applied per place, from
 * that place's own mainland, so nothing is tied to Europe:
 *   Spain keeps the Balearics and drops the Canaries (1,000 km), Portugal drops Madeira and the Azores,
 *   France keeps Corsica and drops Guiana (another continent), Reunion, Mayotte and the Antilles, the
 *   Netherlands drop the Caribbean islands, Norway drops Svalbard, Bear Island and Jan Mayen (420 km
 *   and more of open sea), China keeps the mainland, Hainan and the islands off its coast.
 * The same piece of land: a part that is cut off by another country, not by the sea, belongs to the
 * place (Alaska and its islands for the United States, Kaliningrad for Russia). Hawaii does not.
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
/**
 * Thinned out, a river mouth or a long narrow bay is left as a line that leaves the coast and comes
 * straight back: a hair on the map (the Gambia, the Congo, the St Lawrence). Where the two banks
 * are nearer than this, far from every visited place, the inlet is closed at its mouth. The same
 * goes for a spit of land that thin.
 */
const SPUR_FAR_DEG = 0.25
/**
 * The same hair with one bank longer than the other: the coast runs out to a tip and comes back along
 * its own line, but turns off before it is level with where it left, so the two points beside the tip
 * are far apart and the rule above does not see it. It is drawn as one short dark stroke (the Outer
 * Banks beside Chesapeake Bay). A tip sharper than FOLD_ANGLE whose shorter side ends nearer than
 * this to the longer one is taken off. Islands under FOLD_KM2 keep their thin ends: there the thin end
 * is the island (Long Island), not a slip of the thinning.
 */
const FOLD_FAR_DEG = 0.12
const FOLD_ANGLE = 30
const FOLD_KM2 = 25_000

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

/** A point inside a polygon: its centroid, or for a crooked shape the middle of a line across it. */
function pointIn(poly: Poly): Pt {
  const centroid = centroidOf(poly)
  if (inPoly(centroid[0], centroid[1], poly)) return centroid
  const ring = poly[0]
  const half = ring.length >> 1
  for (let i = 0; i < half; i++) {
    const a = ring[i]
    const b = ring[i + half]
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (inPoly(mid[0], mid[1], poly)) return mid
  }
  return ring[0]
}

/** The rule in the comment at HOP_KM. Biggest polygon first in `kept`. `landOf` says which piece of land a point is on. */
function homeRegion(polys: Poly[], landOf: (p: Pt) => number): { kept: Poly[]; dropped: Poly[] } {
  const sorted = [...polys].sort((a, b) => areaKm2(b) - areaKm2(a))
  const kept = [sorted[0]]
  let rest = sorted.slice(1)
  const home = landOf(pointIn(sorted[0]))
  if (home >= 0 && rest.length) {
    const far: Poly[] = []
    for (const poly of rest) (landOf(pointIn(poly)) === home ? kept : far).push(poly)
    rest = far
  }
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

// Every country merged: all land, no borders inside, and its coast is exactly the coast of the visited shapes.
const allLand = merge(world, countries.geometries as never[]).coordinates as Poly[]

/** The piece of land a point lies on (an index into allLand), or -1 for the sea. For the rule at HOP_KM. */
const landOf = (() => {
  // Outlines with their longitudes made continuous: Eurasia runs on past 180 in Chukotka.
  const pieces = allLand.flatMap((poly, index) => {
    const { ring, turns } = unwrap(poly[0])
    if (turns !== 0) return [] // Antarctica runs around the pole: nobody's mainland
    let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [lon, lat] of ring) {
      w = Math.min(w, lon)
      e = Math.max(e, lon)
      s = Math.min(s, lat)
      n = Math.max(n, lat)
    }
    return [{ index, ring, w, s, e, n }]
  })
  return (p: Pt): number => {
    for (const piece of pieces) {
      if (p[1] < piece.s || p[1] > piece.n) continue
      for (const turn of [0, 360, -360]) {
        const lon = p[0] + turn
        if (lon >= piece.w && lon <= piece.e && inRing(lon, p[1], piece.ring)) return piece.index
      }
    }
    return -1
  }
})()

/**
 * A place that lies across the antimeridian (Russia, Fiji, the Aleutians) is cut along lon 180 in
 * Natural Earth, and its parts are written at both ends of the map. Here they are put next to each
 * other: every part is moved by whole turns until it is within half a turn of the mainland, so the
 * longitudes may leave -180..180 (Chukotka ends at 191). Box, label, triangles and the tag are worked
 * out in that one piece; fillXY stores them back in -180..180 and the engine reads them in one piece
 * again for hit testing (unwrapLon in format.ts).
 */
function inOnePiece(name: string, polys: Poly[]): Poly[] {
  const middle = (ring: Ring) => {
    let w = Infinity
    let e = -Infinity
    for (const [lon] of ring) {
      w = Math.min(w, lon)
      e = Math.max(e, lon)
    }
    return (w + e) / 2
  }
  let home = 0
  return polys.map((poly, index) => {
    const outer = unwrap(poly[0])
    if (outer.turns !== 0) throw new Error(`${name}: a part of it runs once around a pole, which the bake cannot draw as a place`)
    if (index === 0) home = middle(outer.ring)
    const shift = 360 * Math.round((home - middle(outer.ring)) / 360)
    return poly.map((ring, r) => {
      const flat = r === 0 ? outer.ring : unwrap(ring).ring
      // A hole follows its own outline.
      const own = r === 0 ? 0 : 360 * Math.round((outer.ring[0][0] - flat[0][0]) / 360)
      return shift + own === 0 ? flat : flat.map((p): Pt => [p[0] + shift + own, p[1]])
    })
  })
}
/** A longitude that may have left -180..180 (see inOnePiece), back in it. */
const wrapLon = (lon: number) => (lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon)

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
  tag: AtlasTag
  /** The same for the phone's globe, which is smaller and has another plate. */
  tagPhone?: AtlasTag
  /** What the two plates lie on in the view the place is marked in, for the report. */
  covers?: [desktop: string, phone: string]
  box: [number, number, number, number]
  /** `part`: for every triangle, which of the place's polygons (`kept`) it belongs to. */
  mesh?: { points: Pt[]; rings: [number, number][]; triangles: number[]; part: number[] }
}

const PX_PER_KM = pxPerRad(REFERENCE) / EARTH_KM

/** The polygons of one shape of the world file, as [lon, lat] rings. */
const polysOf = (geometry: unknown): Poly[] =>
  asPolys((feature(world, geometry as GeometryObject) as unknown as { geometry: { type: string; coordinates: unknown } }).geometry)

const baked: Baked[] = places.map((place) => {
  const geometry = geometryOf(place.id)
  if (!geometry) throw new Error(`${place.name} (${place.id}) is not a shape in world-atlas/countries-50m.json`)
  const region = homeRegion(polysOf(geometry), landOf)
  const kept = inOnePiece(place.name, region.kept)
  const dropped = region.dropped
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
  if (e - w >= 360) throw new Error(`${place.name}: its home region reaches all the way around the globe, which the bake cannot draw as a place`)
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
  const mesh = { points: [] as Pt[], rings: [] as [number, number][], triangles: [] as number[], part: [] as number[] }
  b.kept.forEach((poly, k) => {
    const part = triangulate(poly, MAX_EDGE_DEG)
    const base = mesh.points.length
    mesh.points.push(...part.points)
    for (const [start, count] of part.rings) mesh.rings.push([base + start, count])
    for (const index of part.triangles) mesh.triangles.push(base + index)
    for (let t = 0; t < part.triangles.length; t += 3) mesh.part.push(k)
  })
  if (mesh.points.length > 32767) throw new Error(`${b.place.name}: ${mesh.points.length} points, more than one place can hold (32,767)`)
  b.mesh = mesh
}

// Symbols that would sit on top of each other become partners: they push each other apart on screen.
const partnerOf = new Map<Baked, Baked>()
for (const a of symbols) {
  let best: Baked | null = null
  for (const b of symbols) if (b !== a && arcDeg(a.label, b.label) < PARTNER_DEG && (!best || arcDeg(a.label, b.label) < arcDeg(a.label, best.label))) best = b
  if (best) partnerOf.set(a, best)
}

// Where the tag stands.
//
// Judged in the view the globe turns to when the place is marked, once for the desktop plate and once
// for the phone's: the phone's globe and plate are others, so each gets its own spot. The plate keeps
// its size in pixels while the globe grows and shrinks with the window, so a spot is judged on every
// globe size the page can show, not on one: China's tag was clear of China on a 700 px globe and lay
// on Manchuria on a 450 px one.
// A shape's tag stands on its north edge, the plate above the foot and open to one side, or hangs from
// its south edge: north of Switzerland every spot is a neighbour, south of it lies the sea. A town
// symbol's tag stands on it or hangs below it. Every spot along both edges is tried with every stem
// length and both sides.
// A tag is out when, on any of the sizes, its stem or plate touches the place it names, or the plate
// would leave the middle of the disc or the part of it the phone shows. Among the rest the cheapest wins:
//   what the plate lies on     the home shape is never covered when anything else is possible.
//                              A visited neighbour costs by the square of the share of it that is
//                              hidden (a plate over all of Belgium is far worse than the same plate
//                              on a corner of Germany), and a good deal more from a sixth of it on
//                              (`most`): a plate over three quarters of Czechia is never the answer
//                              when a longer stem reaches open water. So does each larger island by
//                              itself (all of Hainan is hidden, not 1% of China). A plate that cuts
//                              a neighbour in two costs extra (Norway beside Sweden, Italy's boot).
//                              Another town symbol costs by its share, and all of it a little per
//                              pixel. The sea and land I have not been to cost nothing.
//   distance                   of the foot from the label point, sideways
//   a longer stem              a little by its length: a long stem to the open sea beats a short one onto a neighbour
//   what the stem crosses      the home shape or a town symbol: it would read as theirs
//   a hanging tag, the left side: a little each; two partners open away from each other
// The best spot whose plate opens to the other side is kept too (`alt`): the live globe moves the tag
// there when the first has no room, near the edge of the disc or of the screen (placeTag in engine.ts).
{
  /** The phone's globe is this many times as wide as the screen (--globe-w in travel.css), unless the screen's height holds it back. */
  const PHONE_BLEED = 1.28
  type Style = {
    /** Every globe size the plate must be clear of its own place on, in px. */
    sizes: number[]
    /** The three sizes most people see, on which the cost is added up, and how much each counts. */
    judged: number[]
    weight: number[]
    plate: (p: Place) => Pt
    /** Half of what one can see of a globe this wide, in px: on a phone held upright the screen cuts the disc left and right. */
    seen: (size: number) => number
  }
  /** The two globes a tag is judged on, and the plate each shows. Plate sizes measured in the browser (the phone's sans is an estimate per letter). */
  const STYLES: Style[] = [
    // 448 px is the 1024 px page, 842 px the 1920 px one; a low window makes it smaller still.
    { sizes: [400, 448, 520, 600, REFERENCE, 842], judged: [448, REFERENCE, 842], weight: [1, 2, 1], plate: (p) => [(p.iso.length + p.name.length) * 8.56 + 21, 22], seen: () => Infinity }, // Departure Mono 12 px, code and name
    // 461 to 550 px are phones held upright (360 to 430 px wide), 331 and 396 px the same phones on their side.
    { sizes: [331, 396, 461, 500, 550, 736], judged: [461, 500, 550], weight: [1, 1, 1], plate: (p) => [p.name.length * 8.7 + 18, 28], seen: (size) => (size >= 461 ? size / PHONE_BLEED / 2 : Infinity) }, // the sans face at 15 px, the name alone, at its widest letters
  ]
  const CELL_PX = 2
  /** Points. Hiding a whole neighbour costs as much as a foot 200 px from the label point, or a stem 165 px longer. */
  const COST = { hidden: 100, most: 400, cut: 30, symbol: 150, area: 0.015, far: 0.5, stem: 0.6, crosses: 60, drop: 2, dropShape: 8, left: 1, fewer: 30, apart: 40 }
  /** The share of a neighbour from which on hiding more of it costs `most` as well. */
  const MOST = 1 / 6
  /** An island counts as a whole thing from this size on (px2 on the reference globe); a smaller one by its share of that. A mainland never counts less than SMALL. */
  const ISLAND_PX2 = 300
  const SMALL = 0.4
  /** A plate keeps this far inside the limb (a share of its radius), so the live globe never has to move or fade it at rest. */
  const INSIDE = 0.84
  /** And this many px from where the phone's screen cuts the disc: the live globe starts to fade a plate 20 px from there (SCREEN_EDGE and SCREEN_FADE in engine.ts). */
  const SCREEN_PX = 26

  // Who can be hidden: every polygon of every shape (the mainland weighs 1, an island by its size), and every town symbol.
  type Unit = { place: number; weight: number; symbol: boolean }
  const units: Unit[] = [{ place: -1, weight: 0, symbol: false }] // 0 is nobody
  const unitOf: number[][] = baked.map((b, index) => {
    if (b.draw === 'symbol') {
      units.push({ place: index, weight: 1, symbol: true })
      return [units.length - 1]
    }
    return b.kept.map((poly, k) => {
      const whole = Math.min(1, (areaKm2(poly) * PX_PER_KM ** 2) / ISLAND_PX2)
      units.push({ place: index, weight: k === 0 ? Math.max(SMALL, whole) : whole, symbol: false })
      return units.length - 1
    })
  })

  /** Who is drawn where in one view: a grid of CELL_PX squares holding unit numbers, and how many squares each unit has. */
  function whoIsWhere(yaw: number, pitch: number, size: number, self: Baked) {
    const n = Math.ceil(size / CELL_PX)
    const owner = new Int16Array(n * n)
    const area = new Float64Array(units.length)
    baked.forEach((b, index) => {
      if (!b.mesh) return
      const at = b.mesh.points.map((p) => project(p[0], p[1], yaw, pitch, size))
      const tri = b.mesh.triangles
      for (let t = 0; t < tri.length; t += 3) {
        const A = at[tri[t]]
        const B = at[tri[t + 1]]
        const C = at[tri[t + 2]]
        if (A[2] < HORIZON_Z || B[2] < HORIZON_Z || C[2] < HORIZON_Z) continue
        const det = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
        if (det === 0) continue
        const unit = unitOf[index][b.mesh.part[t / 3]]
        const i0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) / CELL_PX))
        const i1 = Math.min(n - 1, Math.floor(Math.max(A[0], B[0], C[0]) / CELL_PX))
        const j0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) / CELL_PX))
        const j1 = Math.min(n - 1, Math.floor(Math.max(A[1], B[1], C[1]) / CELL_PX))
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const x = (i + 0.5) * CELL_PX
            const y = (j + 0.5) * CELL_PX
            const u = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / det
            const v = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / det
            if (u >= 0 && v >= 0 && u + v <= 1) owner[j * n + i] = unit
          }
      }
    })
    baked.forEach((b, index) => {
      if (b.draw !== 'symbol' || b === self) return
      const at = symbolAt(b, yaw, pitch, size)
      if (!at) return
      const r = symbolSize(size) * (1 / 2 + 1 / 6) + 1
      for (let j = Math.max(0, Math.floor((at[1] - r) / CELL_PX)); j <= Math.min(n - 1, Math.floor((at[1] + r) / CELL_PX)); j++)
        for (let i = Math.max(0, Math.floor((at[0] - r) / CELL_PX)); i <= Math.min(n - 1, Math.floor((at[0] + r) / CELL_PX)); i++)
          if (Math.hypot((i + 0.5) * CELL_PX - at[0], (j + 0.5) * CELL_PX - at[1]) <= r) owner[j * n + i] = unitOf[index][0]
    })
    for (let k = 0; k < owner.length; k++) area[owner[k]]++
    return { n, owner, area }
  }
  /** Where a town symbol is drawn, pushed away from its partner as on the live globe, or null behind the limb. */
  function symbolAt(b: Baked, yaw: number, pitch: number, size: number): Pt | null {
    const at = project(b.label[0], b.label[1], yaw, pitch, size)
    if (nearLimb(at[2]) <= 0) return null
    const partner = partnerOf.get(b)
    if (partner) {
      const other = project(partner.label[0], partner.label[1], yaw, pitch, size)
      if (other[2] > HORIZON_Z) {
        const [dx, dy] = nudge(at[0], at[1], other[0], other[1], symbolSize(size) * SYMBOL.gap)
        return [at[0] + dx, at[1] + dy]
      }
    }
    return [at[0], at[1]]
  }

  const homeIndex = baked.findIndex((b) => b.place.status === 'home')
  type Try = { anchor: Pt; side: 'left' | 'right'; stem: number; drop: boolean; base: number }
  type Found = Try & { cost: number; home: boolean; covered: Map<number, number> }
  /**
   * The best tag for one place on one of the two pages, its second choice on the other side, and
   * what the plate lies on (for the report). `sizes`: the globes it must be clear on.
   */
  function tagsFor(b: Baked, style: Style, sizes: number[]): { first: Found; second: Found | null } | null {
    const me = baked.indexOf(b)
    const yaw = -b.turn[0] * RAD
    const pitch = b.turn[1] * RAD
    const [w, h] = style.plate(b.place)
    // The outline of the place itself, as points: the grid is too coarse for a thin headland.
    const outline = b.kept.flatMap((poly) => densify(poly[0], 0.1))
    const views = sizes.map((size) => ({
      size,
      mid: size / 2,
      radius: (size / 2) * CAMERA.limb,
      seen: style.seen(size),
      cloud: outline.map((p) => project(p[0], p[1], yaw, pitch, size)),
      spot: b.draw === 'symbol' ? symbolAt(b, yaw, pitch, size)! : null,
      grid: style.judged.includes(size) ? whoIsWhere(yaw, pitch, size, b) : null,
    }))
    const weightOf = (size: number) => style.weight[style.judged.indexOf(size)] ?? 1
    const judgedOn = views.reduce((sum, v) => sum + (v.grid ? weightOf(v.size) : 0), 0) || 1
    const reference = views.find((v) => v.grid && v.size === style.judged[1]) ?? views.find((v) => v.grid) ?? views[0]

    /** The plate of a try on one globe: [x0, y0, x1, y1] and the foot. */
    const plateOf = (t: Try, v: (typeof views)[number]) => {
      let ax: number
      let ay: number
      if (v.spot) {
        const d = symbolSize(v.size)
        ax = v.spot[0]
        ay = v.spot[1] + (d / 2 + d / 6 + 2) * (t.drop ? 1 : -1)
      } else [ax, ay] = project(t.anchor[0], t.anchor[1], yaw, pitch, v.size)
      const x0 = t.side === 'right' ? ax : ax - w + 1
      const y0 = t.drop ? ay + t.stem : ay - t.stem - h
      return { ax, ay, x0, y0, x1: x0 + w, y1: y0 + h }
    }
    const judge = (t: Try): Found | null => {
      let cost = t.base + COST.stem * (t.stem - TAG_STEMS[0]) + (t.drop ? (b.draw === 'symbol' ? COST.drop : COST.dropShape) : 0)
      let home = false
      const covered = new Map<number, number>()
      for (const v of views) {
        const { ax, ay, x0, y0, x1, y1 } = plateOf(t, v)
        // Room: inside the limb, and inside what the phone's screen shows of the disc.
        if (Math.hypot(Math.max(Math.abs(x0 - v.mid), Math.abs(x1 - v.mid)), Math.max(Math.abs(y0 - v.mid), Math.abs(y1 - v.mid))) > INSIDE * v.radius) return null
        if (Math.max(v.mid - x0, x1 - v.mid) > v.seen - SCREEN_PX) return null
        // The place it names: no outline under the plate or the stem, and the plate not inside it either.
        for (const [x, y] of v.cloud) {
          if (x > x0 - 3 && x < x1 + 3 && y > y0 - 3 && y < y1 + 3) return null
          if (Math.abs(x - ax) < 2 && (t.drop ? y > ay + 1.5 && y < ay + t.stem : y < ay - 1.5 && y > ay - t.stem)) return null
        }
        if (b.draw === 'shape')
          for (const [sx, sy] of [[(x0 + x1) / 2, (y0 + y1) / 2], [x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
            const under = fromScreen(sx, sy, v.size, yaw, pitch)
            if (under && b.kept.some((poly) => inPoly(under[0], under[1], poly) || inPoly(under[0] + 360, under[1], poly) || inPoly(under[0] - 360, under[1], poly))) return null
          }
        if (!v.grid) continue
        const { n, owner, area } = v.grid
        const i0 = Math.max(0, Math.floor((x0 - 1) / CELL_PX))
        const i1 = Math.min(n - 1, Math.floor((x1 + 1) / CELL_PX))
        const j0 = Math.max(0, Math.floor((y0 - 1) / CELL_PX))
        const j1 = Math.min(n - 1, Math.floor((y1 + 1) / CELL_PX))
        const cells = new Map<number, number>()
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const who = owner[j * n + i]
            if (units[who].place === me) return null // the place it names
            if (who) cells.set(who, (cells.get(who) ?? 0) + 1)
          }
        let here = 0
        // What the stem runs over on its way to the plate.
        const crossed = new Set<number>()
        for (let y = 2; y < t.stem; y += CELL_PX) {
          const [i, j] = [Math.floor(ax / CELL_PX), Math.floor((ay + (t.drop ? y : -y)) / CELL_PX)]
          if (i >= 0 && j >= 0 && i < n && j < n) crossed.add(owner[j * n + i])
        }
        for (const who of crossed) if (units[who].symbol || units[who].place === homeIndex) here += COST.crosses
        // Cut in two: walking once around the plate, a neighbour that comes up twice runs through under it.
        const around: number[] = []
        const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : owner[j * n + i])
        for (let i = i0 - 1; i <= i1 + 1; i++) around.push(cell(i, j0 - 1))
        for (let j = j0; j <= j1; j++) around.push(cell(i1 + 1, j))
        for (let i = i1 + 1; i >= i0 - 1; i--) around.push(cell(i, j1 + 1))
        for (let j = j1; j >= j0; j--) around.push(cell(i0 - 1, j))
        const runs = new Map<number, number>()
        around.forEach((who, k) => {
          if (who && who !== around[(k + around.length - 1) % around.length]) runs.set(who, (runs.get(who) ?? 0) + 1)
        })
        for (const [who, count] of cells) {
          const unit = units[who]
          const share = count / area[who]
          here += unit.symbol ? COST.symbol * share : COST.hidden * unit.weight * share * share + COST.most * unit.weight * Math.max(0, share - MOST)
          if (!unit.symbol && (runs.get(who) ?? 0) > 1) here += COST.cut * unit.weight
          here += COST.area * count * CELL_PX * CELL_PX
          if (unit.place === homeIndex) home = true
          if (v === reference) covered.set(unit.place, (covered.get(unit.place) ?? 0) + count)
        }
        cost += (here * weightOf(v.size)) / judgedOn
        if (v === reference) for (const [place, count] of covered) covered.set(place, count / unitOf[place].reduce((sum, unit) => sum + area[unit], 0))
      }
      return { ...t, cost, home, covered }
    }

    const tries: Try[] = []
    if (b.draw === 'symbol') {
      const partner = partnerOf.get(b)
      // Two partners open away from each other when nothing else decides.
      const shy = partner && b.label[0] < partner.label[0] ? 'right' : 'left'
      for (const drop of [false, true])
        for (const stem of TAG_STEMS)
          for (const side of ['right', 'left'] as const) tries.push({ anchor: b.label, side, stem, drop, base: partner ? (side === shy ? COST.apart : 0) : side === 'left' ? COST.left : 0 })
    } else {
      const main = b.kept[0][0]
      /** The mainland's north and south edge at a longitude; nothing where the mainland does not reach. */
      const edgesAt = (lon: number): { anchor: Pt; drop: boolean }[] => {
        const lats: number[] = []
        for (let i = 0; i < main.length - 1; i++) {
          const p = main[i]
          const q = main[i + 1]
          if (p[0] > lon !== q[0] > lon) lats.push(p[1] + ((lon - p[0]) * (q[1] - p[1])) / (q[0] - p[0]))
        }
        return lats.length ? [{ anchor: [lon, Math.max(...lats)], drop: false }, { anchor: [lon, Math.min(...lats)], drop: true }] : []
      }
      const at = (p: Pt) => project(p[0], p[1], yaw, pitch, REFERENCE)
      const [lx] = at(b.label)
      const STEPS = 48
      for (let i = 0; i <= STEPS; i++)
        for (const { anchor, drop } of edgesAt(b.box[0] + ((b.box[2] - b.box[0]) * (i + 0.5)) / (STEPS + 1))) {
          const [ax] = at(anchor)
          for (const stem of TAG_STEMS)
            for (const side of ['right', 'left'] as const) tries.push({ anchor, side, stem, drop, base: COST.far * Math.abs(ax - lx) + (side === 'left' ? COST.left : 0) })
        }
    }
    // A plate on the home shape loses to any plate that is not.
    const better = (a: Found, than: Found | null) => !than || (a.home === than.home ? a.cost < than.cost : !a.home)
    let first: Found | null = null
    const all: Found[] = []
    for (const t of tries) {
      const found = judge(t)
      if (!found) continue
      all.push(found)
      if (better(found, first)) first = found
    }
    if (!first) return null
    let second: Found | null = null
    for (const found of all) if (found.side !== first.side && better(found, second)) second = found
    return { first, second }
  }

  const round3 = (p: Pt): Pt => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]
  const spotOf = (found: Found): AtlasSpot => {
    const spot: AtlasSpot = { at: round3(found.anchor), side: found.side, stem: found.stem }
    if (found.drop) spot.drop = true
    return spot
  }
  for (const b of baked) {
    const both = STYLES.map((style): { tag: AtlasTag; covers: string } => {
      // On every size if that can be had; else on the three it is judged on; else on the one in the
      // middle. Fewer sizes are also taken when that hides much less of a neighbour: where the first
      // spot has no room, the live globe moves the tag.
      const tries = [style.sizes, style.judged, [style.judged[1]]]
      const [all, judged] = tries.slice(0, 2).map((sizes) => tagsFor(b, style, sizes))
      const fewer = judged && (!all || judged.first.cost + COST.fewer < all.first.cost) && !(judged.first.home && !all?.first.home)
      const sizes = fewer ? tries[1] : all ? tries[0] : tries[2]
      const found = fewer ? judged : (all ?? tagsFor(b, style, sizes))
      if (found) {
        const tag: AtlasTag = spotOf(found.first)
        // The other side: clear on as many sizes as can be had (Norway bends east, a plate opening to the right has to stand at the North Cape).
        let other = found.second
        for (const less of tries.slice(tries.indexOf(sizes) + 1)) {
          if (other) break
          const again = tagsFor(b, style, less)
          other = [again?.first, again?.second].find((spot) => spot && spot.side !== found.first.side) ?? null
        }
        if (other) tag.alt = spotOf(other)
        const lies = [...found.first.covered].map(([place, share]) => `${baked[place].place.iso} ${Math.max(1, Math.round(share * 100))}%`).join(', ')
        const note = sizes === style.sizes ? '' : ` (clear on ${sizes.join(', ')} px only)`
        return { tag, covers: (lies ? `plate on ${lies}` : 'plate on nothing visited') + note }
      }
      // Nothing free (it has not happened): the northernmost point of everything, where nothing can be above.
      const top = b.draw === 'symbol' ? b.label : b.kept.flatMap((poly) => poly[0]).reduce((a, p) => (p[1] > a[1] ? p : a))
      return { tag: { at: round3(top), side: 'right', stem: TAG_STEMS[0] }, covers: 'no free spot' }
    })
    b.tag = both[0].tag
    b.tagPhone = both[1].tag
    b.covers = [both[0].covers, both[1].covers]
  }
}

// Borders between two places that are both drawn: the paper hairlines.
const inner = (
  mesh(world, countries, (a, b) => a !== b && shapeIds.has(String(a.id)) && shapeIds.has(String(b.id))).coordinates as Pt[][]
).map((line) => densify(line, MAX_LINE_DEG))

// ---------- the land ----------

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
  // The two points next to a jump across the antimeridian stay (Antarctica's ring runs once around
  // the pole): the line between them is the one place where the points are not neighbours on the map.
  for (let i = 0; i < n; i++)
    if (Math.abs(ring[(i + 1) % n][0] - ring[i][0]) > 180) keep[i] = keep[(i + 1) % n] = true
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
  const out: Ring = []
  const width: number[] = [] // how narrow an inlet must be here to be closed, in degrees
  for (let i = 0; i < n; i++)
    if (keep[i]) {
      out.push(ring[i])
      width.push(far[i] * SPUR_FAR_DEG)
    }
  const large = areaKm2([ring]) >= FOLD_KM2
  /** Is the coast folded back on itself at this tip (see FOLD_FAR_DEG)? */
  const folded = (a: Pt, tip: Pt, b: Pt, limit: number) => {
    const kx = Math.cos(tip[1] * RAD)
    const [ax, ay, bx, by] = [(a[0] - tip[0]) * kx, a[1] - tip[1], (b[0] - tip[0]) * kx, b[1] - tip[1]]
    const la = Math.hypot(ax, ay)
    const lb = Math.hypot(bx, by)
    const turn = Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by)
    return turn < FOLD_ANGLE * RAD && Math.min(la, lb) * Math.sin(turn) < limit
  }
  // Hairs (see SPUR_FAR_DEG): a point whose two neighbours nearly meet is the tip of one. Take the
  // tip away and let the two neighbours become one point, and the next pair is looked at in turn,
  // so a hair is taken up from its tip to where its banks part.
  for (let i = 0; out.length > 3 && i < out.length; ) {
    const before = (i + out.length - 1) % out.length
    const after = (i + 1) % out.length
    const a = out[before]
    const b = out[after]
    if (width[i] > 0 && Math.abs(a[0] - b[0]) < 180 && Math.abs(a[0] - out[i][0]) < 180 && flatDeg(a, b) < Math.min(width[i], width[before], width[after])) {
      // The mouth closes at the bank that comes first; the tip and the other bank's point go.
      const gone = new Set([out[i], b])
      const at = out.indexOf(a)
      const pairs = out.map((p, k) => [p, width[k]] as const).filter(([p]) => !gone.has(p))
      out.length = width.length = 0
      for (const [p, w] of pairs) {
        out.push(p)
        width.push(w)
      }
      i = Math.max(0, Math.min(at, out.indexOf(a)))
    } else if (large && width[i] > 0 && Math.abs(a[0] - b[0]) < 180 && Math.abs(a[0] - out[i][0]) < 180 && folded(a, out[i], b, (Math.min(width[i], width[before], width[after]) / SPUR_FAR_DEG) * FOLD_FAR_DEG)) {
      // Only the tip goes; the points beside it have new neighbours now, so they are looked at again.
      out.splice(i, 1)
      width.splice(i, 1)
      i = Math.max(0, i - 2)
    } else i++
  }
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
  // The coast crosses the antimeridian between the last point and the first. Both ends of the walk
  // get a point exactly on it, at the latitude where the coast crosses: without them everything
  // between the last point and lon 180 would be cut out of the land, from the coast to the pole.
  const first = turned[0]
  const last = turned[turned.length - 1]
  const startsAt = first[0] < 0 ? -180 : 180
  const across = first[0] - startsAt + (-startsAt - last[0]) // degrees of longitude from the last point to the first
  const seamLat = across === 0 ? last[1] : last[1] + ((first[1] - last[1]) * (-startsAt - last[0])) / across
  const out: V[] = [[startsAt, seamLat, 1], ...turned.map((p): V => [p[0], p[1], 1])]
  out.push([-startsAt, seamLat, 0], [-startsAt, pole, 0], [startsAt, pole, 0])
  return out
}

const q = (deg: number) => Math.round(deg * QUANT)

const pieces: V[][] = []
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
        pieces.push(clean)
      }
    }
  }

// Two pieces that meet along a cut must have the same points on it. Each edge is drawn as a straight
// line, and a cut follows the curve of the globe: where one side has a point that the other side has
// not, a crack a fraction of a pixel wide stays open between them and shows as a pale hair in the
// land (inland of Chesapeake Bay, across Florida). So every piece gets its neighbour's points too.
const onCut = [new Map<number, Set<number>>(), new Map<number, Set<number>>()] // per axis: the cut -> where on it there are points
const cuts = [0, 1].map(() => new Set<number>())
for (let deg = -180; deg <= 180; deg += CELL) for (const set of cuts) set.add(q(deg))
/** Lon 180 and lon -180 are one cut. */
const cutKey = (axis: number, value: number) => (axis === 0 && value === q(-180) ? q(180) : value)
for (const piece of pieces)
  for (const p of piece)
    for (const axis of [0, 1]) {
      if (!cuts[axis].has(p[axis])) continue
      const key = cutKey(axis, p[axis])
      if (!onCut[axis].has(key)) onCut[axis].set(key, new Set())
      onCut[axis].get(key)!.add(p[1 - axis])
    }

const landCount: number[] = []
const landXY: number[] = []
const landCoast: number[] = []
for (const piece of pieces) {
  let count = 0
  piece.forEach((p, i) => {
    const after = piece[(i + 1) % piece.length]
    const add = (x: number, y: number) => {
      landXY.push(x, y)
      landCoast.push(p[2])
      count++
    }
    add(p[0], p[1])
    for (const axis of [0, 1]) {
      if (p[axis] !== after[axis] || !cuts[axis].has(p[axis])) continue
      const [from, to] = [p[1 - axis], after[1 - axis]]
      const between = [...onCut[axis].get(cutKey(axis, p[axis]))!].filter((v) => v > Math.min(from, to) && v < Math.max(from, to))
      between.sort((a, b) => (from < to ? a - b : b - a))
      for (const v of between) add(axis === 0 ? p[0] : v, axis === 0 ? v : p[1])
    }
  })
  if (count > 65535) throw new Error('a piece of land has more than 65,535 points')
  landCount.push(count)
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
    tagPhone: b.tagPhone,
    box: b.box.map((v) => Math.round(v * 1000) / 1000) as [number, number, number, number],
  }
  if (b.mesh) {
    out.vertices = [fillXY.length / 2, b.mesh.points.length]
    out.indices = [fillIndex.length, b.mesh.triangles.length]
    out.rings = b.mesh.rings
    for (const p of b.mesh.points) fillXY.push(q(wrapLon(p[0])), q(p[1]))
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

// ---------- is the baked land the land? ----------
//
// The pieces the engine fills are asked the same question as Natural Earth, at points all over the
// globe: land or sea? Along a thinned coast the two may differ by a hair. Near the poles and along
// the antimeridian they may not differ at all: that is where a ring is opened and closed by hand
// (forCutting), and a slip there cuts a wedge out of Antarctica from the coast to the pole.
const landCheck = (() => {
  const source = multiPolygon(allLand)
  const starts: number[] = []
  for (let piece = 0, base = 0; piece < landCount.length; base += landCount[piece++]) starts.push(base)
  const baked = (lon: number, lat: number) => {
    const x = lon * QUANT
    const y = lat * QUANT
    let inside = false
    for (let piece = 0; piece < landCount.length; piece++) {
      const base = starts[piece]
      const n = landCount[piece]
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = landXY[(base + i) * 2]
        const yi = landXY[(base + i) * 2 + 1]
        const xj = landXY[(base + j) * 2]
        const yj = landXY[(base + j) * 2 + 1]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    return inside
  }
  let points = 0
  let differ = 0
  const wrong: string[] = []
  const ask = (lon: number, lat: number, strict: boolean) => {
    points++
    if (geoContains(source, [lon, lat]) === baked(lon, lat)) return
    differ++
    if (strict) wrong.push(`${lon.toFixed(1)}/${lat}`)
  }
  // Everywhere, off the lines the land is cut along (multiples of CELL).
  for (let lat = -86.3; lat < 87; lat += 7.5) for (let lon = -178.7; lon < 180; lon += 7.5) ask(lon, lat, false)
  // Around the poles and on both sides of the antimeridian, well inside the land or the sea.
  for (const lat of [-89.6, -88, -86.5, -85.2, 85.2, 88, 89.6]) for (let lon = -179.9; lon <= 180; lon += 5.995) ask(lon, lat, true)
  for (let lat = -84.1; lat < 85; lat += 4.6) for (const lon of [-179.9, -178.4, 178.4, 179.9]) ask(lon, lat, false)
  if (wrong.length) throw new Error(`The baked land differs from Natural Earth near a pole, at lon/lat ${wrong.slice(0, 12).join(', ')}: look at forCutting.`)
  if (differ > points * 0.01) throw new Error(`The baked land differs from Natural Earth at ${differ} of ${points} points: more than a thinned coast explains.`)
  return { points, differ }
})()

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

// Near the limb the coast fades, as on the live globe (LINE_VERTEX in shaders.ts): there it is a
// matter of depth, and on the picture depth is distance from the middle, so a round mask does it.
const coastFade = (() => {
  const STOPS = 8
  const stops: string[] = []
  for (let k = 0; k <= STOPS; k++) {
    const z = LIMB_FADE.full + ((LIMB_FADE.gone - LIMB_FADE.full) * k) / STOPS
    const radius = (Math.sqrt(1 - z * z) * FOCAL) / (CAMERA.distance - z) / CAMERA.limb // as a share of the limb's
    const grey = Math.round(nearLimb(z) * 255)
    stops.push(`<stop offset="${radius.toFixed(4)}" stop-color="rgb(${grey},${grey},${grey})"/>`)
  }
  return (
    `<radialGradient id="f" gradientUnits="userSpaceOnUse" cx="${BOX / 2}" cy="${BOX / 2}" r="${(BOX / 2) * CAMERA.limb}">${stops.join('')}</radialGradient>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${BOX}" height="${BOX}"><rect width="${BOX}" height="${BOX}" fill="url(#f)"/></mask>`
  )
})()

// data-hash: `npm run check` compares it with the list, so a picture left over from an older list is caught.
const still = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}" fill="none" stroke-linejoin="round" data-hash="${hash}">`,
  `<style>path,.e{vector-effect:non-scaling-stroke}.b{stroke-width:1px}@media (max-width:519.98px){.b{stroke-width:.75px}}</style>`,
  `<defs>${coastFade}</defs>`,
  `<path stroke="${INK}" stroke-opacity=".14" d="${pathData(multiLine(grid), 6)}"/>`,
  `<path fill="${INK}" fill-opacity=".06" fill-rule="evenodd" d="${pathData(multiPolygon(land), 5)}"/>`,
  `<path fill="${INK}" fill-rule="evenodd" d="${pathData(multiPolygon(visitedShapes), 2)}"/>`,
  `<path fill="${ORANGE}" fill-rule="evenodd" d="${pathData(multiPolygon(homeShapes), 2)}"/>`,
  `<path mask="url(#m)" stroke="${INK}" stroke-opacity=".55" d="${pathData(multiLine(coastLines), 2)}"/>`,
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
say('place                  km2      px2  draw    kept dropped  points triangles  label point')
for (const b of baked) {
  say(
    `${b.place.name.padEnd(16)} ${Math.round(b.km2).toLocaleString('en-US').padStart(9)} ${b.px2.toFixed(1).padStart(8)}  ${b.draw.padEnd(6)} ${String(b.kept.length).padStart(5)} ${String(b.dropped.length).padStart(7)} ${String(b.mesh?.points.length ?? 0).padStart(7)} ${String((b.mesh?.triangles.length ?? 0) / 3).padStart(9)}  ${`[${b.label}]`.padEnd(17)} ${b.draw === 'symbol' ? `symbol${partnerOf.has(b) ? `, pushed apart from ${partnerOf.get(b)!.place.name}` : ''}` : ''}`,
  )
  const spot = (tag: AtlasSpot) => `${tag.drop ? 'below' : 'above'} ${tag.side.padEnd(5)} stem ${tag.stem}${b.draw === 'shape' ? ` at [${tag.at}]` : ''}`
  for (const [where, tag, covers] of [['desktop', b.tag, b.covers?.[0]], ['phone', b.tagPhone, b.covers?.[1]]] as const)
    if (tag) say(`${''.padEnd(16)} tag, ${where.padEnd(7)}: ${spot(tag)}${covers ? `, ${covers}` : ''}${tag.alt ? `; else ${spot(tag.alt)}` : ''}`)
  if (b.dropped.length)
    say(`${''.padEnd(16)} dropped (lon, lat): ${b.dropped.map((poly) => `(${centroidOf(poly).map((v) => v.toFixed(1))})`).join(' ')}`)
}
say()
say(`A shape is drawn from ${SYMBOL_BELOW_PX2} px2 on a ${REFERENCE} px globe (${Math.round(SYMBOL_BELOW_PX2 / PX_PER_KM ** 2).toLocaleString('en-US')} km2); below that a place gets the symbol.`)
say(`Land: ${landBefore.toLocaleString('en-US')} points at 1:50m, ${land.reduce((n, poly) => n + poly.reduce((m, ring) => m + ring.length, 0), 0).toLocaleString('en-US')} after thinning beyond ${NEAR_DEG} degrees; ${landCount.length.toLocaleString('en-US')} pieces (${fullCells.toLocaleString('en-US')} of them whole ${CELL} degree squares), ${(landXY.length / 2).toLocaleString('en-US')} points, ${landCoast.filter(Boolean).length.toLocaleString('en-US')} coast segments.`)
say(`Checked against Natural Earth at ${landCheck.points.toLocaleString('en-US')} points: ${landCheck.differ} differ, all at a thinned coast.`)
say(`Visited shapes: ${shapes.length}, ${(fillXY.length / 2).toLocaleString('en-US')} points, ${(fillIndex.length / 3).toLocaleString('en-US')} triangles. Inner borders: ${inner.length} lines, ${inner.reduce((n, line) => n + line.length - 1, 0).toLocaleString('en-US')} segments. Graticule: ${grid.reduce((n, line) => n + line.length - 1, 0).toLocaleString('en-US')} segments.`)
say()
say(`${'part'.padEnd(30)} ${'raw B'.padStart(10)} ${'gzip B'.padStart(10)}`)
say(row('header (JSON)', headerBytes.length + 12, gz(headerBytes)))
for (const section of sections) say(row(`  ${section.name}`, section.bytes.length, gz(section.bytes), `${section.count.toLocaleString('en-US')} values`))
say(row('atlas.bin', raw.length, zipped.length, 'stored gzipped: this is what is fetched'))
say(row('still.svg', Buffer.byteLength(still), gz(still)))
say(row('total', raw.length + Buffer.byteLength(still), zipped.length + gz(still), 'budget: about 200,000 gzip'))
