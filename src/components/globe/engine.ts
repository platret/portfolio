// The live globe: a printed atlas plate that turns. No React in here; the React wrapper reaches
// this file through import() only (mount.ts), so three is never in the first download.
//
// How it is drawn (5 draw calls, no depth buffer, no light):
//   1 graticule            instanced line quads
//   2 the other land       triangle fans into the stencil buffer, each one flipping it (even-odd) ...
//   3                      ... then one triangle over the canvas paints the tint where the stencil says land
//   4 the places I know    flat triangles; the colour of each place comes from a one-row texture
//   5 coast, inner borders, limb, town symbols     instanced quads again
// The data arrives ready from the bake (data.ts): nothing is triangulated in the browser.
//
// What moves (ported from the prototype that won, with the judges' fixes):
//   drag    1:1 in the middle of the disc, no easing while the pointer is down
//   release the speed of the last 100 ms carries on and dies away; a new press stops it dead
//   mark    a damped spring on both angles that starts from whatever speed the globe has
//   idle    a slow sway around the view, only while nobody points at it and nothing is marked
// It draws only when something changed, and only while it is on screen in a visible tab.

import {
  AlwaysStencilFunc,
  BufferAttribute,
  BufferGeometry,
  Camera,
  DataTexture,
  DoubleSide,
  GLSL3,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  InvertStencilOp,
  KeepStencilOp,
  Matrix3,
  Mesh,
  NearestFilter,
  NoColorSpace,
  NotEqualStencilFunc,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector3,
  Vector4,
  WebGLRenderer,
  ZeroStencilOp,
} from 'three'
import { LINE_STRIDE } from './data.ts'
import type { Atlas } from './data.ts'
import type { AtlasPlace } from './format.ts'
import { insidePlace } from './data.ts'
import { CAMERA, FOCAL, HORIZON, LIMB_FADE, pxPerRad, SYMBOL, symbolSize, TAG_ROOM, TAG_STEMS } from './format.ts'
import { COVER_FRAGMENT, COVER_VERTEX, FILL_FRAGMENT, FILL_VERTEX, LAND_FRAGMENT, LAND_VERTEX, LINE_FRAGMENT, LINE_VERTEX } from './shaders.ts'
import { fromScreen, nearLimb, nudge, project, RAD } from './view.ts'

export type GlobeOptions = {
  /** Literal colours ('#0b0b0b'), not CSS variables: inside .ground-paper the site's variables are swapped. */
  colors: { ink: string; paper: string; accent: string }
  /** The tag of a marked place: 'desktop' is Departure Mono capitals with the code, 'phone' the sans face at 15 px. */
  tag: 'desktop' | 'phone'
  /** prefers-reduced-motion. No idle sway, no momentum, a marked place jumps into view. Dragging still works. */
  reducedMotion: boolean
}

/** What the pointer did on the globe. 'hover' changes the place under the mouse; 'tap' and 'escape' change the pressed place. */
export type PointerMark = { iso: string | null; source: 'hover' | 'tap' | 'escape' }

export type GlobeHandle = {
  /** true once the first frame is on screen; false when WebGL was refused or the globe was destroyed first. Never rejects. */
  ready: Promise<boolean>
  /** Press a place (the globe turns to it) or release with null. For the list. Sends no PointerMark. */
  mark(iso: string | null): void
  /**
   * Mark a place without pressing it, or null. A row under the mouse marks only; with `turn` the globe
   * also turns to it (a row that has the keyboard focus). The sway waits while a place is marked this way.
   * Sends no PointerMark.
   */
  hover(iso: string | null, turn?: boolean): void
  /** Hear what the pointer marks on the globe; a place the mouse already rests on is said at once. Returns the function that stops listening. */
  onPointerMark(listener: (mark: PointerMark) => void): () => void
  setReducedMotion(reduced: boolean): void
  /** Put [lon, lat] in the middle and hold still until somebody touches the globe. For screenshots and tests. */
  look(lon: number, lat: number, animate?: boolean): void
  /** Numbers for tests. */
  debug(): GlobeDebug
  /** Stops everything and releases it: frames, listeners, observers, GPU memory, the WebGL context, the elements it added. */
  destroy(): void
}

export type GlobeDebug = {
  mode: 'rest' | 'drag' | 'coast' | 'spring' | 'idle'
  /** The middle of the view. */
  lon: number
  lat: number
  /** The place that is drawn as marked, and the pressed one. */
  marked: string | null
  pressed: string | null
  /** Frames drawn since the start, and WebGL draw calls in the last one. */
  draws: number
  calls: number
  /** CSS pixels across, and canvas pixels per CSS pixel. */
  size: number
  ratio: number
  live: boolean
}

const PITCH_MAX = 72 * RAD
const FRICTION = 0.42 // seconds: how long a throw takes to die away
const SPRING = { omega: 6.4, zeta: 0.82 } // the turn to a place: about 0.7 s with one small overshoot
const SWAY = { amplitude: 9 * RAD, period: 52, ease: 1.5 }
const IDLE_AFTER = { mouse: 2200, touch: 6000 } // ms of quiet before the sway starts again
const FIRST_SWAY = 900 // ms after the globe is first seen
const FADE = 0.09 // seconds: a place going from ink to tint or back
const TAP = 5 // px: a press that moved less is a tap
const ARM = 6 // px sideways before a finger takes the globe
const THROW_MAX = 4 // rad/s
const REACH = { mouse: 9, touch: 16 } // px around a town symbol that still count as it, over the sea and over land I have not been to
const DIRECT = 3.5 // px around the drawn symbol that count as it over a visited country: the country keeps the rest
const SHORE = 4 // px: a finger this close to the coast of a visited country has pressed the country
const TINT = 0.3 // the other visited places while one is marked: ink at 30% on paper
const PALE = 0.4 // home while another place is marked
const LAND = 0.06
const GRID = 0.14
const COAST = 0.55
const NARROW = 520 // px: under this the inner borders are 0.75 px, as in the still
const SCREEN_EDGE = 8 // px a tag's plate keeps from where the box is cut off (the phone's globe is wider than the screen)
const SCREEN_FADE = 12 // and over this many px before that it fades, as it does towards the limb
const CLEAR = { enter: 4, stay: 1 } // px around a plate that must be free of the shape it names: more to move there than to stay

/**
 * One way a tag can stand: where its foot is, to which side its plate opens, how long its stem is, and whether it hangs below the foot.
 * `slide` is only there on a spot the live globe found by itself (findSpot): the share of the plate that lies left of the stem.
 */
type Spot = { at: readonly [number, number]; side: 'left' | 'right'; stem: number; drop: boolean; slide?: number }
/** What findSpot tries: columns across the place, stems, and shares of the plate left of the stem. */
const SEARCH = { columns: 10, stems: [14, 32, 58], slides: [0.5, 1, 0] }

/** Does the segment a-b touch the box x0..x1, y0..y1? */
function crosses(ax: number, ay: number, bx: number, by: number, x0: number, y0: number, x1: number, y1: number): boolean {
  if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) return false
  if ((ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1) || (bx >= x0 && bx <= x1 && by >= y0 && by <= y1)) return true
  // Both ends are outside: it touches the box unless all four corners lie on one side of its line.
  const dx = bx - ax
  const dy = by - ay
  const a = (x0 - ax) * dy - (y0 - ay) * dx
  const b = (x1 - ax) * dy - (y0 - ay) * dx
  const c = (x1 - ax) * dy - (y1 - ay) * dx
  const d = (x0 - ax) * dy - (y1 - ay) * dx
  return !((a > 0 && b > 0 && c > 0 && d > 0) || (a < 0 && b < 0 && c < 0 && d < 0))
}

type Rgb = [number, number, number]

const hex = (color: string): Rgb => {
  const value = Number.parseInt(color.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}
const mix = (from: Rgb, to: Rgb, share: number): Rgb => [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * share) as Rgb
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement) {
  const node = document.createElement(tag)
  node.className = className
  node.setAttribute('aria-hidden', 'true')
  parent.append(node)
  return node
}

/**
 * Starts the globe in `root`, the square box that also holds the still picture (class "globe" from
 * globe.css). Returns at once; the first frame comes a few short steps later (see `ready`).
 * Never throws: when WebGL is refused, `ready` is false and the still stays.
 */
export function createGlobe(root: HTMLElement, atlas: Atlas, options: GlobeOptions): GlobeHandle {
  const places = atlas.header.places
  const byIso = new Map(places.map((place, index) => [place.iso, index]))
  const symbols = places.flatMap((place, index) => (place.draw === 'symbol' ? [index] : []))
  const shapes = places.flatMap((place, index) => (place.draw === 'shape' ? [index] : []))
  const home = places.findIndex((place) => place.status === 'home' && place.draw === 'shape')
  const ink = hex(options.colors.ink)
  const paper = hex(options.colors.paper)
  const accent = hex(options.colors.accent)

  // ---- elements --------------------------------------------------------------------------------
  // The custom cursor (Cursor.tsx) picks ink or paper for its dot from the CSS backgrounds under
  // the pointer, and a canvas has none. `tone` is an unseen layer whose background says what the
  // canvas shows there: ink over an ink country, nothing elsewhere. The cursor stays its small dot
  // on the map: grown into its link ring it would veil Luxembourg, the very shape pointed at. The
  // tag and the row say what is under it.
  const tone = el('div', 'globe-tone', root)
  const canvas = el('canvas', 'globe-canvas', root)
  const tag = el('div', 'globe-tag', root)
  tag.dataset.style = options.tag
  tag.style.setProperty('--globe-ink', options.colors.ink)
  tag.style.setProperty('--globe-paper', options.colors.paper)
  tag.style.setProperty('--globe-accent', options.colors.accent)
  const tagIn = el('div', 'globe-tag__in', tag)
  el('i', 'globe-tag__stem', tagIn)
  const plate = el('span', 'globe-tag__plate', tagIn)
  const tagCode = el('span', 'globe-tag__code', plate)
  const tagName = el('span', 'globe-tag__name', plate)

  let dead = false
  let settle: (live: boolean) => void = () => {}
  const ready = new Promise<boolean>((resolve) => (settle = resolve))
  const listeners = new Set<(mark: PointerMark) => void>()
  const emit = (iso: string | null, source: PointerMark['source']) => {
    for (const listener of [...listeners]) listener({ iso, source })
  }

  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, depth: false, stencil: true, powerPreference: 'default' })
  } catch {
    for (const node of [tone, canvas, tag]) node.remove()
    settle(false)
    const nothing = () => {}
    return {
      ready,
      mark: nothing,
      hover: nothing,
      onPointerMark: () => nothing,
      setReducedMotion: nothing,
      look: nothing,
      debug: () => ({ mode: 'rest', lon: 0, lat: 0, marked: null, pressed: null, draws: 0, calls: 0, size: 0, ratio: 1, live: false }),
      destroy: nothing,
    }
  }
  renderer.setPixelRatio(1) // the canvas size is set in device pixels below
  renderer.setClearColor(0x000000, 0)
  renderer.sortObjects = false // the order below is the order on the plate

  // ---- the plate -------------------------------------------------------------------------------
  const turn = new Matrix3()
  const palette = new Uint8Array((places.length + 1) * 4)
  const paletteTexture = new DataTexture(palette, places.length + 1, 1, RGBAFormat, UnsignedByteType)
  paletteTexture.minFilter = paletteTexture.magFilter = NearestFilter
  paletteTexture.generateMipmaps = false
  paletteTexture.colorSpace = NoColorSpace

  const rgba = ([r, g, b]: Rgb, alpha: number) => new Vector4(r / 255, g / 255, b / 255, alpha)
  const shared = { uTurn: { value: turn }, uPalette: { value: paletteTexture } }
  const flat = { glslVersion: GLSL3, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide } as const

  const lineMaterial = new RawShaderMaterial({
    ...flat,
    vertexShader: LINE_VERTEX,
    fragmentShader: LINE_FRAGMENT,
    uniforms: {
      ...shared,
      uHalf: { value: 1 },
      uRatio: { value: 1 },
      uColor: { value: [rgba(ink, GRID), rgba(ink, COAST), rgba(paper, 1), rgba(ink, 1)] },
      uWidth: { value: [1, 1, 1, 1] },
      uSymbol: { value: SYMBOL.floor },
      uPaper: { value: new Vector3(paper[0] / 255, paper[1] / 255, paper[2] / 255) },
    },
  })
  const landMaterial = new RawShaderMaterial({
    ...flat,
    vertexShader: LAND_VERTEX,
    fragmentShader: LAND_FRAGMENT,
    uniforms: { uTurn: shared.uTurn },
    colorWrite: false,
    stencilWrite: true,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: InvertStencilOp,
    stencilZFail: InvertStencilOp,
    stencilZPass: InvertStencilOp,
  })
  const coverMaterial = new RawShaderMaterial({
    ...flat,
    vertexShader: COVER_VERTEX,
    fragmentShader: COVER_FRAGMENT,
    uniforms: { uColor: { value: rgba(ink, LAND) } },
    stencilWrite: true,
    stencilFunc: NotEqualStencilFunc,
    stencilRef: 0,
    stencilFail: KeepStencilOp,
    stencilZFail: ZeroStencilOp,
    stencilZPass: ZeroStencilOp,
  })
  const fillMaterial = new RawShaderMaterial({ ...flat, vertexShader: FILL_VERTEX, fragmentShader: FILL_FRAGMENT, uniforms: shared })

  const corners = new BufferAttribute(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), 2)
  const quad = new BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1)
  const lines = (segments: Float32Array) => {
    const geometry = new InstancedBufferGeometry()
    const buffer = new InstancedInterleavedBuffer(segments, LINE_STRIDE)
    geometry.setAttribute('corner', corners)
    geometry.setIndex(quad)
    geometry.setAttribute('from', new InterleavedBufferAttribute(buffer, 3, 0))
    geometry.setAttribute('to', new InterleavedBufferAttribute(buffer, 3, 3))
    geometry.setAttribute('kind', new InterleavedBufferAttribute(buffer, 2, 6))
    geometry.instanceCount = segments.length / LINE_STRIDE
    return geometry
  }
  const landGeometry = new BufferGeometry()
  landGeometry.setAttribute('position', new BufferAttribute(atlas.landPosition, 3))
  landGeometry.setIndex(new BufferAttribute(atlas.landIndex, 1))
  const coverGeometry = new BufferGeometry()
  coverGeometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const fillGeometry = new BufferGeometry()
  fillGeometry.setAttribute('position', new BufferAttribute(atlas.fillPosition, 3))
  fillGeometry.setAttribute('place', new BufferAttribute(atlas.fillPlace, 1))
  fillGeometry.setIndex(new BufferAttribute(atlas.fillIndex, 1))

  const scene = new Scene()
  const camera = new Camera()
  const layers = [
    new Mesh(lines(atlas.under), lineMaterial),
    new Mesh(landGeometry, landMaterial),
    new Mesh(coverGeometry, coverMaterial),
    new Mesh(fillGeometry, fillMaterial),
    new Mesh(lines(atlas.over), lineMaterial),
  ]
  for (const layer of layers) {
    layer.frustumCulled = false
    layer.matrixAutoUpdate = false
    scene.add(layer)
  }
  scene.matrixWorldAutoUpdate = false

  // ---- state -----------------------------------------------------------------------------------
  let yaw = -atlas.header.camera.view[0] * RAD
  let pitch = atlas.header.camera.view[1] * RAD
  let rawPitch = pitch // where the pointer has pulled it, before the rubber band
  let vyaw = 0
  let vpitch = 0
  let mode: GlobeDebug['mode'] = 'rest'
  let target = { yaw, pitch }
  let idle = { base: yaw, t: 0 } // t: seconds the sway has run

  let size = 0
  let ratio = 1
  let perRad = 1
  let frame = 0
  let timer = 0
  let last = 0
  let dirty = true
  let evenFrame = false
  let draws = 0

  let warm = false // the GPU has everything
  let live = false // a frame is on screen
  let lost = false
  let onScreen = false
  let over = false // the mouse is on the disc
  let frozen = false
  let reduced = options.reducedMotion
  let lastTouch = -1
  let lastKind: 'mouse' | 'touch' = 'mouse'

  let pressed = -1 // by a tap or by mark()
  let hovered = -1 // under the mouse on the globe
  let asked = -1 // by hover()
  let marked = -1 // the one that is drawn as marked
  const level = new Float32Array(places.length).fill(1) // 1 full colour, 0 tint
  const goal = new Float32Array(places.length).fill(1)
  let fading = false
  const plateSize = [0, 0] // the tag's plate in CSS pixels, unscaled; 0 = not measured for these words yet
  let spots: Spot[] = [] // the ways the marked place's tag can stand, the bake's choice first
  let ownSpots = 0 // how many of them come from the bake; one found by findSpot may follow
  let spotNow = 0 // the one it stands in
  let spotSet: Spot | null = null // the one the elements are set up for
  let slideSet = 0 // px the plate is moved along its stem
  const clip = [-Infinity, Infinity] // what one can see of the box, left to right in its own pixels

  type Down = { id: number; x: number; y: number; x0: number; y0: number; armed: boolean; far: number; touch: boolean; caught: boolean }
  let down: Down | null = null
  let samples: { t: number; yaw: number; pitch: number }[] = []
  let pointer: [number, number] | null = null // the mouse, in CSS pixels of the box
  let client: [number, number] | null = null // the mouse, in the window: the page can scroll under it
  let scrolled = 0 // the frame that reads the hover again after a scroll

  // ---- where things are ------------------------------------------------------------------------
  const spot = [0, 0, 0]
  /** Where a town symbol is drawn (CSS pixels, and how much of it is left near the limb), or false behind it. */
  function symbolSpot(index: number): boolean {
    const place = places[index]
    const at = project(place.label[0], place.label[1], yaw, pitch, size)
    const left = nearLimb(at[2])
    if (left <= 0) return false
    spot[0] = at[0]
    spot[1] = at[1]
    spot[2] = left
    if (place.partner !== undefined) {
      const other = places[place.partner]
      const theirs = project(other.label[0], other.label[1], yaw, pitch, size)
      if (theirs[2] > HORIZON) {
        const [dx, dy] = nudge(at[0], at[1], theirs[0], theirs[1], symbolSize(size) * SYMBOL.gap)
        spot[0] += dx
        spot[1] += dy
      }
    }
    return true
  }
  function symbolAt(x: number, y: number, reach: number): number {
    let best = -1
    let nearest = reach
    for (const index of symbols) {
      if (!symbolSpot(index)) continue
      const distance = Math.hypot(spot[0] - x, spot[1] - y)
      if (distance <= nearest) {
        nearest = distance
        best = index
      }
    }
    return best
  }
  function shapeAt(x: number, y: number): number {
    const at = fromScreen(x, y, size, yaw, pitch)
    if (!at) return -1
    for (const index of shapes) if (insidePlace(places[index], atlas.fillLonLat, at[0], at[1])) return index
    return -1
  }
  /**
   * The place at a point of the box, or -1. A town symbol is small, so it also answers a little
   * around itself: REACH over the sea and over land I have not been to, but only DIRECT px beyond
   * what is drawn where a visited country lies under the pointer. That country is a target too, and
   * with the wide reach a tap on half of Italy would press Vatican City.
   */
  const found = { symbol: -1, shape: -1 }
  function pick(x: number, y: number, kind: 'mouse' | 'touch'): number {
    let shape = shapeAt(x, y)
    // A finger that lands on the water a hair off a coast meant the country.
    if (shape < 0 && kind === 'touch') for (let i = 0; i < 4 && shape < 0; i++) shape = shapeAt(x + (i === 0 ? SHORE : i === 1 ? -SHORE : 0), y + (i === 2 ? SHORE : i === 3 ? -SHORE : 0))
    found.shape = shape
    const drawn = symbolSize(size) * (1 / 2 + 1 / 6) + DIRECT
    const symbol = (found.symbol = symbolAt(x, y, shape >= 0 ? drawn : Math.max(drawn, REACH[kind])))
    return symbol >= 0 ? symbol : shape
  }
  /** Pointer event -> CSS pixels of the box (also right while the box is scaled by a transform). */
  function local(event: PointerEvent): [number, number] {
    const rect = root.getBoundingClientRect()
    const scale = rect.width ? size / rect.width : 1
    return [(event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale]
  }

  // ---- marking ---------------------------------------------------------------------------------
  /** Where the bake put the place's tag for this page: the phone's globe and plate are others than the desktop's. */
  const tagOf = (place: AtlasPlace) => (options.tag === 'phone' ? (place.tagPhone ?? place.tag) : place.tag)
  /**
   * Every way the place's tag can stand, best first: the bake's choice, its second choice (the
   * other side, on a foot of its own), each of them turned to the other side, a town's tag above
   * instead of below, and all of that on longer stems. The bake judged the first two in the view
   * the place is marked in; the live globe is also dragged, sized and hovered in other views, and
   * takes the first one that has room (see placeTag).
   */
  function spotsOf(place: AtlasPlace): Spot[] {
    const baked = tagOf(place)
    const turned = (spot: Spot): Spot => ({ ...spot, side: spot.side === 'left' ? 'right' : 'left' })
    const first: Spot = { at: baked.at, side: baked.side, stem: baked.stem, drop: baked.drop === true }
    const second: Spot | null = baked.alt ? { at: baked.alt.at, side: baked.alt.side, stem: baked.alt.stem, drop: baked.alt.drop === true } : null
    const feet = second ? [first, second] : [first]
    if (place.draw === 'symbol') feet.push({ ...first, drop: !first.drop })
    const list = [...feet, ...feet.map(turned)]
    for (const stem of TAG_STEMS) for (const foot of feet) if (stem > foot.stem) list.push({ ...foot, stem }, turned({ ...foot, stem }))
    return list
  }
  function setSpot(index: number) {
    const spot = spots[index]
    spotSet = spot
    tag.dataset.side = spot.side
    if (spot.drop) tag.dataset.drop = ''
    else delete tag.dataset.drop
    tag.style.setProperty('--stem', `${spot.stem}px`)
  }
  function refreshMark() {
    const next = hovered >= 0 ? hovered : asked >= 0 ? asked : pressed
    if (next === marked) return
    marked = next
    for (let i = 0; i < places.length; i++) goal[i] = marked < 0 || i === marked ? 1 : 0
    fading = true
    if (marked >= 0) {
      const place = places[marked]
      tagCode.textContent = place.iso
      tagName.textContent = place.name
      spots = spotsOf(place)
      ownSpots = spots.length
      spotNow = 0
      setSpot(0)
      delete tag.dataset.hide
      plateSize[0] = 0 // new words: measure the plate again
      if (place.status === 'home') tag.dataset.home = ''
      else delete tag.dataset.home
      tag.dataset.on = ''
    } else delete tag.dataset.on
    dirty = true
    wake()
  }
  function press(index: number, source: PointerMark['source'] | null) {
    if (index !== pressed) {
      pressed = index
      if (source) emit(index >= 0 ? places[index].iso : null, source)
    }
    refreshMark()
    if (index >= 0) turnTo(places[index].turn[0], places[index].turn[1])
    else scheduleIdle()
  }
  /**
   * Reads what is under the mouse: the hover, and what the custom cursor should see.
   * `mapMoved`: the pointer is still and the map slid under it. Then the hover follows the map, with
   * one exception: while a place is pressed, a place that merely slides under the pointer does not
   * take the mark away from it (press France, the globe turns, and Spain is under the pointer now).
   */
  function read(mapMoved: boolean) {
    let under = -1
    found.shape = -1
    if (pointer && size) under = pick(pointer[0], pointer[1], 'mouse')
    const shape = found.shape
    if (!down) {
      let next = under
      if (mapMoved && pressed >= 0 && next !== hovered) next = -1
      if (next !== hovered) {
        hovered = next
        emit(next >= 0 ? places[next].iso : null, 'hover')
        refreshMark()
      }
    }
    const dark = shape >= 0 && places[shape].status !== 'home' && level[shape] > 0.5
    tone.style.backgroundColor = dark ? options.colors.ink : ''
  }

  // ---- draw ------------------------------------------------------------------------------------
  const solid = places.map((place) => (place.status === 'home' ? accent : ink))
  const faint = places.map((place) => (place.status === 'home' ? mix(paper, accent, PALE) : mix(paper, ink, TINT)))
  function paint() {
    for (let i = 0; i < places.length; i++) {
      const colour = mix(faint[i], solid[i], level[i])
      palette.set([Math.round(colour[0]), Math.round(colour[1]), Math.round(colour[2]), 255], (i + 1) * 4)
    }
    paletteTexture.needsUpdate = true
  }
  function setLive(next: boolean) {
    if (next === live) return
    live = next
    if (live) root.dataset.live = ''
    else delete root.dataset.live
  }
  // ---- the tag ---------------------------------------------------------------------------------
  /** A place's outlines where they are on screen right now: x, y per point, in the order of its rings; NaN behind the limb. */
  const outlines: (Float32Array | undefined)[] = []
  function outline(index: number): Float32Array {
    const place = places[index]
    const rings = place.rings ?? []
    const first = place.vertices?.[0] ?? 0
    let out = outlines[index]
    if (!out) out = outlines[index] = new Float32Array(rings.reduce((sum, ring) => sum + ring[1], 0) * 2)
    const cy = Math.cos(yaw)
    const sy = Math.sin(yaw)
    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    const half = size / 2
    const xyz = atlas.fillPosition
    let o = 0
    for (const [start, count] of rings)
      for (let i = (first + start) * 3, end = i + count * 3; i < end; i += 3, o += 2) {
        const x1 = xyz[i] * cy + xyz[i + 2] * sy
        const z1 = -xyz[i] * sy + xyz[i + 2] * cy
        const depth = xyz[i + 1] * sp + z1 * cp
        if (depth < HORIZON) {
          out[o] = Number.NaN
          continue
        }
        const k = (half * FOCAL) / (CAMERA.distance - depth)
        out[o] = half + x1 * k
        out[o + 1] = half - (xyz[i + 1] * cp - z1 * sp) * k
      }
    return out
  }
  /** Does a box on screen lie on a place as it is drawn right now? `points` is outline(index), worked out once per frame. */
  function liesOn(index: number, points: Float32Array, x0: number, y0: number, x1: number, y1: number): boolean {
    const place = places[index]
    let o = 0
    for (const [, count] of place.rings ?? []) {
      for (let k = 0, j = count - 1; k < count; j = k++) {
        const a = o + j * 2
        const b = o + k * 2
        if (points[a] !== points[a] || points[b] !== points[b]) continue // behind the limb
        if (crosses(points[a], points[a + 1], points[b], points[b + 1], x0, y0, x1, y1)) return true
      }
      o += count * 2
    }
    // No outline runs through the box: it is all inside the place or all outside.
    const under = fromScreen((x0 + x1) / 2, (y0 + y1) / 2, size, yaw, pitch)
    return under !== null && insidePlace(place, atlas.fillLonLat, under[0], under[1])
  }

  /** Where one of the marked place's spots is in this view: foot, plate, and how far out it reaches. */
  const where = { x: 0, y: 0, edge: 0, x0: 0, y0: 0, x1: 0, y1: 0, out: 0, slide: 0 }
  /** Fills `where` for a spot. False when its foot is behind the limb. */
  function locate(stand: Spot): boolean {
    const place = places[marked]
    if (place.draw === 'symbol') {
      if (!symbolSpot(marked)) return false
      const d = symbolSize(size) * (LIMB_FADE.small + (1 - LIMB_FADE.small) * spot[2])
      const clear = d / 2 + d / 6 + 2 // the stem starts clear of the symbol
      where.x = spot[0]
      where.y = spot[1] + (stand.drop ? clear : -clear)
      where.edge = spot[2]
    } else {
      const foot = project(stand.at[0], stand.at[1], yaw, pitch, size)
      where.edge = nearLimb(foot[2])
      where.x = foot[0]
      where.y = foot[1]
    }
    if (where.edge <= 0) return false
    // The plate at the size the foot alone would give it: it only gets smaller from there, and a
    // smaller plate on the same foot is further in.
    const grown = 0.8 + 0.2 * where.edge
    where.x0 = where.x + (stand.side === 'right' ? 0 : 1 - plateSize[0]) * grown
    where.slide = 0
    if (stand.slide !== undefined) {
      // A plate that slides along its stem: as far left as asked, then back inside what one can see.
      const wide = plateSize[0] * grown
      const free = where.x - stand.slide * (wide - 1)
      where.x0 = Math.max(clip[0] + SCREEN_EDGE, Math.min(clip[1] - SCREEN_EDGE - wide, free))
      where.slide = (where.x0 - where.x) / grown
    }
    where.x1 = where.x0 + plateSize[0] * grown
    const near = where.y + (stand.drop ? stand.stem : -stand.stem) * grown
    const far = near + (stand.drop ? plateSize[1] : -plateSize[1]) * grown
    where.y0 = Math.min(near, far)
    where.y1 = Math.max(near, far)
    // How far out the plate's farthest corner is, as a share of the limb's radius ...
    const middle = size / 2
    const radius = middle * CAMERA.limb
    where.out = Math.hypot(Math.max(Math.abs(where.x0 - middle), Math.abs(where.x1 - middle)), Math.max(Math.abs(where.y0 - middle), Math.abs(where.y1 - middle))) / radius
    // ... and where the box itself is cut off (the phone's globe runs off both sides of the screen),
    // that edge counts like the limb: SCREEN_EDGE px before it there is no tag left, SCREEN_FADE px
    // earlier it starts to fade and looks for another spot.
    if (stand.slide !== undefined) {
      if (where.x < where.x0 || where.x > where.x1 - 1) where.out = 2 // slid off its stem: the foot is at the very edge of the screen, or past it
    } else if (clip[0] > 0 || clip[1] < size) {
      const gap = Math.min(where.x0 - clip[0], clip[1] - where.x1)
      where.out = Math.max(where.out, TAG_ROOM.gone - ((gap - SCREEN_EDGE) * (TAG_ROOM.gone - TAG_ROOM.full)) / SCREEN_FADE)
    }
    return true
  }
  /**
   * None of the marked place's spots has room, but the place is still in view: half of Norway at the
   * edge of a phone's screen. This looks for a foot on the part one can see (the place's highest and
   * lowest points in a few columns, or the town itself) from which a plate, slid along its stem as
   * far as it must, stays on the screen, inside the limb and off the place. Null when there is none.
   */
  function findSpot(own: Float32Array | null, orange: Float32Array | null): Spot | null {
    const place = places[marked]
    const feet: { at: readonly [number, number]; drop: boolean }[] = []
    if (!own) feet.push({ at: place.label, drop: false }, { at: place.label, drop: true })
    else {
      const middle = size / 2
      const reach = middle * CAMERA.limb * TAG_ROOM.full
      const left = Math.max(clip[0] + SCREEN_EDGE, 0)
      const right = Math.min(clip[1] - SCREEN_EDGE, size)
      const seen = (o: number) => own[o] > left && own[o] < right && Math.hypot(own[o] - middle, own[o + 1] - middle) < reach
      let west = Infinity
      let east = -Infinity
      for (let o = 0; o < own.length; o += 2)
        if (seen(o)) {
          west = Math.min(west, own[o])
          east = Math.max(east, own[o])
        }
      if (west > east) return null
      const top = new Int32Array(SEARCH.columns).fill(-1)
      const bottom = new Int32Array(SEARCH.columns).fill(-1)
      for (let o = 0; o < own.length; o += 2) {
        if (!seen(o)) continue
        const column = Math.min(SEARCH.columns - 1, Math.floor(((own[o] - west) / Math.max(1, east - west)) * SEARCH.columns))
        if (top[column] < 0 || own[o + 1] < own[top[column] + 1]) top[column] = o
        if (bottom[column] < 0 || own[o + 1] > own[bottom[column] + 1]) bottom[column] = o
      }
      // outline() keeps the points in the order of the rings: back from there to degrees.
      const degrees = (o: number): readonly [number, number] => {
        let k = o / 2
        for (const [start, count] of place.rings ?? []) {
          if (k < count) {
            const i = ((place.vertices?.[0] ?? 0) + start + k) * 2
            return [atlas.fillLonLat[i], atlas.fillLonLat[i + 1]]
          }
          k -= count
        }
        return place.label
      }
      // From the middle of what one can see outwards.
      const order = Array.from(top.keys()).sort((a, b) => Math.abs(a - (SEARCH.columns - 1) / 2) - Math.abs(b - (SEARCH.columns - 1) / 2))
      for (const [drop, edge] of [[false, top], [true, bottom]] as const) for (const column of order) if (edge[column] >= 0) feet.push({ at: degrees(edge[column]), drop })
    }
    let second: Spot | null = null
    for (const stem of SEARCH.stems)
      for (const foot of feet)
        for (const slide of SEARCH.slides) {
          const spot: Spot = { ...foot, side: 'right', stem, slide }
          if (!locate(spot) || where.out > TAG_ROOM.back) continue
          const { x, y, x0, y0, x1, y1 } = where
          if (own) {
            if (liesOn(marked, own, x0 - CLEAR.enter, y0 - CLEAR.enter, x1 + CLEAR.enter, y1 + CLEAR.enter)) continue
            // Nor may the stem run over the place on its way to the plate.
            if (liesOn(marked, own, x - 0.5, foot.drop ? y + 2 : y1, x + 0.5, foot.drop ? y0 : y - 2)) continue
          }
          if (!orange || !liesOn(home, orange, x0 - CLEAR.enter, y0 - CLEAR.enter, x1 + CLEAR.enter, y1 + CLEAR.enter)) return spot
          second ??= spot
        }
    return second
  }
  /**
   * The tag of the marked place. Its foot stands on the place; its plate is 80 to 160 px wide and
   * must stay on the globe with all four corners (TAG_ROOM in format.ts), on the part of the globe
   * one can see, and off the shape it names. It stands where the bake put it while that holds.
   * When it does not (near the edge, on a smaller globe, in a view the bake never saw), it moves
   * to the first of its other spots that has room, and comes back when the first has room again.
   * When none has, it looks for a new foot on the part of the place one can still see (findSpot).
   * Only when that fails too (the place is at the limb, or off the screen) it fades and shrinks
   * where it is and is gone before a corner reaches the edge.
   * The home shape is the one orange on the plate: no tag lies on it while another spot is free.
   */
  function placeTag() {
    if (marked < 0) return
    const place = places[marked]
    if (!plateSize[0]) {
      plateSize[0] = plate.offsetWidth
      plateSize[1] = plate.offsetHeight
    }
    const own = place.draw === 'shape' ? outline(marked) : null
    const orange = home >= 0 && home !== marked ? outline(home) : null
    /** 0: the spot is free. 1: its plate lies on the home shape. 2: on the shape it names. 3: no room, or behind the limb. */
    const state = (index: number, moving: boolean) => {
      if (!locate(spots[index]) || where.out > (moving ? TAG_ROOM.back : TAG_ROOM.turn)) return 3
      const pad = moving ? CLEAR.enter : CLEAR.stay
      if (own && liesOn(marked, own, where.x0 - pad, where.y0 - pad, where.x1 + pad, where.y1 + pad)) return 2
      if (orange && liesOn(home, orange, where.x0 - pad, where.y0 - pad, where.x1 + pad, where.y1 + pad)) return 1
      return 0
    }
    // A spot is left only for a better one, and it takes more room to move to a spot than to stay
    // on it: a tag that moved stays there until the bake's spot is good again.
    let now = state(spotNow, false)
    const first = spotNow === 0 ? now : state(0, true)
    if (spotNow !== 0 && first <= 1 && first <= now) {
      spotNow = 0
      now = first
    } else if (now > 0) {
      for (let i = 1; i < spots.length && now > 0; i++) {
        if (i === spotNow) continue
        const there = state(i, true)
        if (there < now && there <= 1) {
          spotNow = i
          now = there
        }
      }
      const found = now > 1 ? findSpot(own, orange) : null
      if (found) {
        spots[ownSpots] = found
        spotNow = ownSpots
        now = 0
      }
    }
    if (spots[spotNow] !== spotSet) setSpot(spotNow)
    if (!locate(spots[spotNow])) {
      tag.style.visibility = 'hidden'
      return
    }
    // A plate that would lie on its own shape is not shown, not even while it fades for want of
    // room: the shape is what it points at.
    if (now === 2 || (now === 3 && own && liesOn(marked, own, where.x0, where.y0, where.x1, where.y1))) tag.dataset.hide = ''
    else delete tag.dataset.hide
    const out = Math.max(0, Math.min(1, (TAG_ROOM.gone - where.out) / (TAG_ROOM.gone - TAG_ROOM.full)))
    const left = Math.min(where.edge, out * out * (3 - 2 * out))
    if (left <= 0) {
      tag.style.visibility = 'hidden'
      return
    }
    // Whole device pixels, so the letters stay sharp.
    const step = window.devicePixelRatio || 1
    const slide = Math.round(where.slide * step) / step
    if (slide !== slideSet) {
      slideSet = slide
      plate.style.translate = slide ? `${slide}px 0` : ''
    }
    tag.style.visibility = 'visible'
    tag.style.opacity = left.toFixed(3)
    tag.style.transform = `translate(${Math.round(where.x * step) / step}px, ${Math.round(where.y * step) / step}px) scale(${(0.8 + 0.2 * left).toFixed(3)})`
  }
  function draw() {
    if (!warm || lost || !size || dead) return
    // The screen's pixel density changed and nobody said so (see watchDensity): size the canvas first.
    if ((window.devicePixelRatio || 1) !== drawnFor && resize()) return
    dirty = false
    const cy = Math.cos(yaw)
    const sy = Math.sin(yaw)
    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    turn.set(cy, 0, sy, sy * sp, cp, -cy * sp, -sy * cp, sp, cy * cp)
    renderer.render(scene, camera)
    draws++
    placeTag()
    setLive(true)
    // The hover follows the map while it moves under a still pointer.
    if (pointer) read(true)
  }

  // ---- motion ----------------------------------------------------------------------------------
  const canIdle = (now: number) =>
    warm && !reduced && onScreen && !document.hidden && !over && !down && !frozen && pressed < 0 && asked < 0 && now - lastTouch > IDLE_AFTER[lastKind]

  function tick(now: number) {
    frame = 0
    if (dead || !warm || lost || !size || !onScreen || document.hidden) return // asleep: wake() starts it again
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
    last = now
    let moved = false

    if (mode === 'spring') {
      const steps = Math.ceil(dt / (1 / 120))
      const h = dt / steps
      for (let i = 0; i < steps; i++) {
        vyaw += (-SPRING.omega * SPRING.omega * (yaw - target.yaw) - 2 * SPRING.zeta * SPRING.omega * vyaw) * h
        vpitch += (-SPRING.omega * SPRING.omega * (pitch - target.pitch) - 2 * SPRING.zeta * SPRING.omega * vpitch) * h
        yaw += vyaw * h
        pitch += vpitch * h
      }
      if (Math.abs(yaw - target.yaw) < 0.0005 && Math.abs(pitch - target.pitch) < 0.0005 && Math.hypot(vyaw, vpitch) < 0.004) {
        yaw = target.yaw
        pitch = target.pitch
        vyaw = vpitch = 0
        mode = 'rest'
      }
      rawPitch = pitch
      moved = true
    } else if (mode === 'coast') {
      yaw += vyaw * dt
      pitch += vpitch * dt
      const decay = Math.exp(-dt / FRICTION)
      vyaw *= decay
      vpitch *= decay
      if (Math.abs(pitch) > PITCH_MAX) {
        // Thrown past the limit: no wall. A spring takes it from here, to where the throw would
        // have ended sideways and back to the limit, and it keeps a part of the speed it had.
        target = { yaw: yaw + vyaw * FRICTION, pitch: Math.sign(pitch) * PITCH_MAX }
        vpitch *= 0.35
        mode = 'spring'
      } else if (Math.hypot(vyaw, vpitch) < 0.004) {
        vyaw = vpitch = 0
        mode = 'rest'
      }
      rawPitch = pitch
      moved = true
    } else if (mode === 'idle') {
      if (!canIdle(now)) {
        // Somebody arrived: let the sway run out instead of stopping dead.
        mode = 'coast'
      } else {
        // Its clock counts drawn time only. On the wall clock the globe would jump, after a sleep
        // (a hidden tab, the section off screen), to where the sway would have been by then.
        idle.t += dt
        const t = idle.t
        const next = idle.base + SWAY.amplitude * Math.sin((2 * Math.PI * t) / SWAY.period) * (1 - Math.exp(-t / SWAY.ease))
        vyaw = (next - yaw) / dt
        yaw = next
        evenFrame = !evenFrame
        moved = evenFrame // the sway is slow: every second frame is enough
      }
    }

    if (mode === 'rest' && canIdle(now)) {
      mode = 'idle'
      idle = { base: yaw, t: 0 }
      vyaw = vpitch = 0
    }

    if (fading) {
      fading = false
      for (let i = 0; i < places.length; i++) {
        if (level[i] === goal[i]) continue
        const step = dt / FADE
        level[i] = goal[i] > level[i] ? Math.min(goal[i], level[i] + step) : Math.max(goal[i], level[i] - step)
        if (level[i] !== goal[i]) fading = true
      }
      paint()
      moved = true
    }

    if (moved || dirty) draw()
    if (frame) return // the draw found a new hover and asked for the next frame itself
    if (fading || dirty || (mode !== 'rest' && mode !== 'drag')) frame = requestAnimationFrame(tick)
    else scheduleIdle()
  }

  function wake() {
    if (frame || dead) return
    last = performance.now() - 16
    frame = requestAnimationFrame(tick)
  }
  /** When the globe is at rest, look again once the quiet time is over. */
  function scheduleIdle() {
    clearTimeout(timer)
    // No timer while the sway cannot start anyway: leaving the disc, a release and coming back on screen ask again.
    if (reduced || frozen || pressed >= 0 || asked >= 0 || !onScreen || over || down || document.hidden || dead) return
    const wait = Math.max(60, IDLE_AFTER[lastKind] - (performance.now() - lastTouch) + 30)
    timer = window.setTimeout(wake, wait)
  }
  const touched = (kind: 'mouse' | 'touch' = 'mouse') => {
    lastTouch = performance.now()
    lastKind = kind
    frozen = false
  }

  function turnTo(lon: number, lat: number, animate = true) {
    const wanted = -lon * RAD
    // The short way round.
    let delta = (wanted - yaw) % (2 * Math.PI)
    if (delta > Math.PI) delta -= 2 * Math.PI
    if (delta < -Math.PI) delta += 2 * Math.PI
    target = { yaw: yaw + delta, pitch: Math.max(-PITCH_MAX, Math.min(PITCH_MAX, lat * RAD)) }
    if (!animate || reduced) {
      yaw = target.yaw
      pitch = rawPitch = target.pitch
      vyaw = vpitch = 0
      mode = 'rest'
      dirty = true
    } else {
      if (mode === 'idle' || mode === 'rest') vyaw = vpitch = 0
      mode = 'spring' // keeps the speed it has: a turn can start out of a throw
    }
    wake()
  }

  // ---- pointer ---------------------------------------------------------------------------------
  /** Past the pitch limit the globe follows less and less. */
  const rubber = (raw: number) => {
    if (Math.abs(raw) <= PITCH_MAX) return raw
    const beyond = Math.abs(raw) - PITCH_MAX
    return Math.sign(raw) * (PITCH_MAX + (0.3 * beyond) / (1 + beyond * 2.2))
  }
  function capture(event: PointerEvent) {
    try {
      root.setPointerCapture(event.pointerId)
    } catch {
      // the pointer is already gone
    }
    root.dataset.drag = ''
  }
  function onDown(event: PointerEvent) {
    if (down) return // a second finger is not for the globe
    // Until the first frame is drawn the box shows the still picture: a press on it presses nothing.
    // (Acted on, it would turn a globe nobody sees yet, and the list would never hear of it.)
    // The same goes while the drawing context is lost: the still is back, and the globe behind it must stay put.
    if (!warm || lost) return
    // Ctrl and a click is the context menu on a Mac: the page never hears that button go up.
    if (event.pointerType === 'mouse' && (event.button !== 0 || event.ctrlKey)) return
    const touch = event.pointerType !== 'mouse'
    // A press that stops a thrown globe is a catch, not a tap: it must not press the place that happens to be under it.
    const caught = mode === 'coast' && Math.hypot(vyaw, vpitch) > 0.05
    // Catch it: whatever the globe was doing stops under the pointer.
    mode = 'drag'
    vyaw = vpitch = 0
    rawPitch = pitch
    touched(touch ? 'touch' : 'mouse')
    down = { id: event.pointerId, x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, armed: !touch, far: 0, touch, caught }
    samples = [{ t: performance.now(), yaw, pitch }]
    if (down.armed) capture(event)
    wake()
  }
  function onMove(event: PointerEvent) {
    if (event.pointerType === 'mouse') {
      pointer = local(event)
      client = [event.clientX, event.clientY]
    }
    if (!down) {
      if (event.pointerType === 'mouse' && warm && !lost) read(false)
      return
    }
    if (event.pointerId !== down.id) return
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      // The button went up where the page could not hear it (a menu, another window). Let go
      // here, with no throw, or the globe would stick to the mouse until the next click.
      release(event, true)
      return
    }
    down.far = Math.max(down.far, Math.hypot(event.clientX - down.x0, event.clientY - down.y0))
    if (!down.armed) {
      // A finger: sideways turns the globe, up and down belongs to the page (touch-action: pan-y).
      const dx = event.clientX - down.x0
      const dy = event.clientY - down.y0
      if (Math.abs(dx) < ARM || Math.abs(dx) < Math.abs(dy)) return
      down.armed = true
      down.x = event.clientX
      down.y = event.clientY
      capture(event)
    }
    const dx = event.clientX - down.x
    const dy = event.clientY - down.y
    down.x = event.clientX
    down.y = event.clientY
    // 1:1 in the middle of the disc: a pixel of pointer is a pixel of map there.
    yaw += dx / perRad / Math.max(0.35, Math.cos(pitch))
    rawPitch += dy / perRad
    pitch = rubber(rawPitch)
    const now = performance.now()
    samples.push({ t: now, yaw, pitch })
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift()
    touched(down.touch ? 'touch' : 'mouse')
    dirty = true
    wake()
  }
  function onUp(event: PointerEvent) {
    if (down && event.pointerId === down.id) release(event, event.type === 'pointercancel')
  }
  /**
   * The browser took the pointer away from the box (it also says so after every normal release,
   * when nothing is held any more). Only the box's own capture counts: a finger is first held by
   * the element it came down on, and that one loses it the moment the box takes over.
   */
  function onCaptureLost(event: PointerEvent) {
    if (event.target === root && down && event.pointerId === down.id) release(event, true)
  }
  /** The end of a press. `cancelled`: it did not end with the button or the finger going up here, so it is no tap and no throw. */
  function release(event: PointerEvent, cancelled: boolean) {
    const was = down
    if (!was) return
    down = null
    delete root.dataset.drag
    touched(was.touch ? 'touch' : 'mouse')
    const now = performance.now()
    const first = samples[0]
    const latest = samples[samples.length - 1]
    const span = (latest.t - first.t) / 1000
    const thrown = !cancelled && !reduced && span >= 0.016 && now - latest.t <= 80 // held still before letting go: no throw

    if (!cancelled && was.far < TAP && !was.caught) {
      // A tap, not a drag. On a place it presses it, on the pressed place or on the sea it releases.
      const [x, y] = local(event)
      const place = pick(x, y, was.touch ? 'touch' : 'mouse')
      mode = 'rest'
      press(place === pressed ? -1 : place, 'tap')
    } else if (Math.abs(pitch) > PITCH_MAX) {
      // Pulled past the limit: spring back to it.
      vyaw = thrown ? (latest.yaw - first.yaw) / span : 0
      vpitch = 0
      target = { yaw: yaw + vyaw * FRICTION, pitch: Math.sign(pitch) * PITCH_MAX }
      if (reduced) {
        pitch = target.pitch
        mode = 'rest'
      } else mode = 'spring'
    } else {
      vyaw = vpitch = 0
      if (thrown) {
        vyaw = (latest.yaw - first.yaw) / span
        vpitch = (latest.pitch - first.pitch) / span
        const speed = Math.hypot(vyaw, vpitch)
        if (speed > THROW_MAX) {
          vyaw *= THROW_MAX / speed
          vpitch *= THROW_MAX / speed
        }
      }
      mode = Math.hypot(vyaw, vpitch) > 0.02 ? 'coast' : 'rest'
    }
    rawPitch = pitch
    dirty = true
    wake()
  }
  function onEnter(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    over = true
    wake()
  }
  function onLeave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    leave()
  }
  function leave() {
    over = false
    pointer = client = null
    read(false)
    touched('mouse')
    scheduleIdle()
  }
  /**
   * The page scrolled (the wheel is the page's, on the globe too). A mouse that rests on the globe
   * hears nothing of it, so the place under it is read again here, once per frame.
   */
  function onScroll() {
    if (!over || !client || down || scrolled) return
    scrolled = requestAnimationFrame(() => {
      scrolled = 0
      if (dead || !over || !client || down || !size) return
      const rect = root.getBoundingClientRect()
      const scale = rect.width ? size / rect.width : 1
      const x = (client[0] - rect.left) * scale
      const y = (client[1] - rect.top) * scale
      // The disc slid away from under the mouse: that is a leave nobody told us about.
      if (Math.hypot(x - size / 2, y - size / 2) > size / 2) return leave()
      pointer = [x, y]
      read(true)
    })
  }
  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || pressed < 0 || !onScreen) return
    // Escape closes one thing. When a layer above the page took it (the command palette), or one
    // is open and about to (the menu), the pressed place stays.
    if (event.defaultPrevented || document.querySelector('[aria-modal="true"], dialog[open]')) return
    press(-1, 'escape')
  }

  // ---- size, sleep, lost context ---------------------------------------------------------------
  let measured = 0
  let drawnFor = 0 // the devicePixelRatio the canvas was sized for
  /** Sizes the canvas for the box and the screen. Returns true when it changed (then it has drawn too). */
  function resize(width = measured || root.clientWidth): boolean {
    if (dead) return false
    measured = width
    if (!width) {
      size = 0
      return false
    }
    drawnFor = window.devicePixelRatio || 1
    const step = Math.min(drawnFor, 2) // more than 2 is not worth its memory on a phone
    const pixels = Math.max(1, Math.round(width * step))
    if (width === size && pixels === canvas.width) return false
    size = width
    ratio = pixels / width
    perRad = pxPerRad(size)
    // The canvas is a whole number of device pixels wide, so a hairline is not smeared by scaling.
    canvas.style.width = canvas.style.height = `${pixels / step}px`
    renderer.setSize(pixels, pixels, false)
    lineMaterial.uniforms.uHalf.value = pixels / 2
    lineMaterial.uniforms.uRatio.value = ratio
    lineMaterial.uniforms.uWidth.value = [1, 1, size < NARROW ? 0.75 : 1, 1]
    lineMaterial.uniforms.uSymbol.value = symbolSize(size)
    plateSize[0] = 0
    see()
    draw() // in the same step: setting the size empties the canvas
    return true
  }
  /**
   * What one can see of the box, left to right: a parent may cut it off (the phone's globe is
   * wider than the screen), and so does the window. A tag keeps inside it (see locate).
   * Sideways only: up and down the page scrolls, and nothing stays cut off.
   */
  function see() {
    const rect = root.getBoundingClientRect()
    if (!rect.width || !size) return
    let left = 0
    let right = document.documentElement.clientWidth
    for (let node = root.parentElement; node; node = node.parentElement) {
      if (getComputedStyle(node).overflowX === 'visible') continue
      const cut = node.getBoundingClientRect()
      left = Math.max(left, cut.left)
      right = Math.min(right, cut.right)
    }
    const scale = size / rect.width
    clip[0] = (left - rect.left) * scale
    clip[1] = (right - rect.left) * scale
  }
  const onWindowSize = () => {
    see()
    dirty = true
    wake()
  }
  const sizes = new ResizeObserver((entries) => resize(entries[entries.length - 1].contentRect.width))
  sizes.observe(root)
  const sight = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting
    if (!onScreen) return
    if (lastTouch < 0) lastTouch = performance.now() - IDLE_AFTER.mouse + FIRST_SWAY // first sight: sway after a moment
    wake()
  })
  sight.observe(root)
  const onVisibility = () => {
    if (!document.hidden) wake()
  }
  // The window moved to another screen, or the page was zoomed. A media query says so while the
  // globe is at rest; draw() looks as well, in case the event does not come.
  let density: MediaQueryList | null = null
  const onDensity = () => {
    watchDensity()
    resize()
  }
  function watchDensity() {
    density?.removeEventListener('change', onDensity)
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    density.addEventListener('change', onDensity)
  }
  watchDensity()
  const onLost = (event: Event) => {
    event.preventDefault() // "I will take it back": without this the browser never restores it
    lost = true
    setLive(false) // the still shows again meanwhile
  }
  const onRestored = () => {
    // three has set its side up again (its listener was added first); everything is uploaded anew by this draw.
    lost = false
    paletteTexture.needsUpdate = true
    draw()
    wake()
  }

  root.addEventListener('pointerdown', onDown)
  root.addEventListener('pointermove', onMove)
  root.addEventListener('pointerup', onUp)
  root.addEventListener('pointercancel', onUp)
  root.addEventListener('lostpointercapture', onCaptureLost)
  root.addEventListener('pointerenter', onEnter)
  root.addEventListener('pointerleave', onLeave)
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
  // capture: a scroll does not bubble, and the globe may stand in a scroller of its own one day.
  window.addEventListener('scroll', onScroll, { passive: true, capture: true })
  window.addEventListener('resize', onWindowSize)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  // ---- start: a few short steps instead of one long one ------------------------------------------
  // Shaders are compiled off the main thread where the browser can, and each layer's buffers go to
  // the GPU in a step of their own. The canvas is not shown until the whole plate has been drawn.
  void (async () => {
    try {
      await pause()
      if (dead) return
      paint()
      await renderer.compileAsync(scene, camera)
      for (const layer of layers) {
        if (dead) return
        for (const other of layers) other.visible = other === layer
        renderer.render(scene, camera)
        await pause()
      }
      if (dead) return
      for (const layer of layers) layer.visible = true
      warm = true
      resize()
      if (!live) draw()
      wake()
      settle(live)
    } catch {
      settle(false)
    }
  })()

  return {
    ready,
    mark(iso) {
      const index = iso === null ? -1 : (byIso.get(iso) ?? -1)
      if (index >= 0) touched('mouse')
      press(index, null)
    },
    hover(iso, turn = false) {
      const next = iso === null ? -1 : (byIso.get(iso) ?? -1)
      if (next === asked && !turn) return
      asked = next
      touched('mouse') // the list was used: the sway waits as it does after the mouse
      refreshMark()
      if (asked >= 0 && turn) turnTo(places[asked].turn[0], places[asked].turn[1])
      else if (asked < 0) scheduleIdle()
    },
    onPointerMark(listener) {
      listeners.add(listener)
      // The mouse may have rested on the globe before anybody listened: say what it points at now.
      if (hovered >= 0) listener({ iso: places[hovered].iso, source: 'hover' })
      return () => listeners.delete(listener)
    },
    setReducedMotion(next) {
      reduced = next
      if (reduced && mode !== 'drag') {
        if (mode === 'spring') {
          yaw = target.yaw
          pitch = rawPitch = target.pitch
        }
        mode = 'rest'
        vyaw = vpitch = 0
        dirty = true
      }
      wake()
    },
    look(lon, lat, animate = false) {
      turnTo(lon, lat, animate)
      frozen = true
      clearTimeout(timer)
    },
    debug: () => ({
      mode,
      lon: ((((-yaw / RAD + 180) % 360) + 360) % 360) - 180,
      lat: pitch / RAD,
      marked: marked >= 0 ? places[marked].iso : null,
      pressed: pressed >= 0 ? places[pressed].iso : null,
      draws,
      calls: renderer.info.render.calls,
      size,
      ratio,
      live,
    }),
    destroy() {
      if (dead) return
      dead = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      sizes.disconnect()
      sight.disconnect()
      density?.removeEventListener('change', onDensity)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('lostpointercapture', onCaptureLost)
      root.removeEventListener('pointerenter', onEnter)
      root.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onWindowSize)
      cancelAnimationFrame(scrolled)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      listeners.clear()
      for (const layer of layers) layer.geometry.dispose()
      for (const material of [lineMaterial, landMaterial, coverMaterial, fillMaterial]) material.dispose()
      paletteTexture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      for (const node of [tone, canvas, tag]) node.remove()
      delete root.dataset.live
      delete root.dataset.drag
      settle(false)
    },
  }
}
