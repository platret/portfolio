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
import { CAMERA, HORIZON, LIMB_FADE, pxPerRad, SYMBOL, symbolSize, TAG_ROOM } from './format.ts'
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
  /** Hear what the pointer marks on the globe. Returns the function that stops listening. */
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
  let tagSide: 'left' | 'right' = 'right' // the side the plate opens to right now
  let tagHeld = false // the plate could not turn inward (it would lie on its own shape) and fades where it is

  type Down = { id: number; x: number; y: number; x0: number; y0: number; armed: boolean; far: number; touch: boolean; caught: boolean }
  let down: Down | null = null
  let samples: { t: number; yaw: number; pitch: number }[] = []
  let pointer: [number, number] | null = null // the mouse, in CSS pixels of the box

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
      const baked = tagOf(place)
      tag.dataset.side = tagSide = baked.side
      tagHeld = false
      if (baked.drop) tag.dataset.drop = ''
      else delete tag.dataset.drop
      tag.style.setProperty('--stem', `${baked.stem}px`)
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
  /**
   * The tag of the marked place. Its foot stands on the place; its plate is 80 to 160 px wide and
   * must stay on the globe with all four corners (TAG_ROOM in format.ts): near the edge it opens
   * towards the middle of the disc, fades and shrinks, and is gone before a corner reaches the limb.
   */
  function placeTag() {
    if (marked < 0) return
    const place = places[marked]
    const at = tagOf(place)
    const drop = at.drop === true
    let x: number
    let y: number
    let edge: number
    if (place.draw === 'symbol') {
      if (!symbolSpot(marked)) {
        tag.style.visibility = 'hidden'
        return
      }
      const d = symbolSize(size) * (LIMB_FADE.small + (1 - LIMB_FADE.small) * spot[2])
      const clear = d / 2 + d / 6 + 2 // the stem starts clear of the symbol
      x = spot[0]
      y = spot[1] + (drop ? clear : -clear)
      edge = spot[2]
    } else {
      const foot = project(at.at[0], at.at[1], yaw, pitch, size)
      edge = nearLimb(foot[2])
      x = foot[0]
      y = foot[1]
    }
    if (edge <= 0) {
      tag.style.visibility = 'hidden'
      return
    }
    if (!plateSize[0]) {
      plateSize[0] = plate.offsetWidth
      plateSize[1] = plate.offsetHeight
    }
    // How far out the plate's farthest corner is, as a share of the limb's radius. Judged at the
    // size the foot alone would give it: the plate only gets smaller from there, and a smaller
    // plate on the same foot is further in.
    const middle = size / 2
    const grown = 0.8 + 0.2 * edge
    const stem = at.stem
    const reach = (side: 'left' | 'right') => {
      const x0 = x - middle + (side === 'right' ? 0 : 1 - plateSize[0]) * grown
      const x1 = x0 + plateSize[0] * grown
      const y0 = y - middle + (drop ? stem : -stem) * grown
      const y1 = y0 + (drop ? plateSize[1] : -plateSize[1]) * grown
      return Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(y0), Math.abs(y1))) / (middle * CAMERA.limb)
    }
    /** Would the plate lie on the shape it names? Then it stays where the bake put it and fades there. */
    const onItself = (side: 'left' | 'right') => {
      if (place.draw !== 'shape') return false
      const x0 = x + (side === 'right' ? 0 : 1 - plateSize[0]) * grown
      const y0 = y + (drop ? stem : -stem) * grown
      for (let i = 0; i <= 4; i++)
        for (let j = 0; j <= 2; j++) {
          const under = fromScreen(x0 + (plateSize[0] * grown * i) / 4, y0 + ((drop ? plateSize[1] : -plateSize[1]) * grown * j) / 2, size, yaw, pitch)
          if (under && insidePlace(place, atlas.fillLonLat, under[0], under[1])) return true
        }
      return false
    }
    const baked = at.side
    const inward = x < middle ? 'right' : 'left'
    // The side is decided once, when the baked side runs out of room, and holds until it has room
    // again: a tag that turned stays turned, one that could not turn fades where it is.
    let side = baked
    if (baked === inward) tagHeld = false
    else if (tagSide === baked && !tagHeld) {
      if (reach(baked) > TAG_ROOM.turn) {
        if (onItself(inward)) tagHeld = true
        else side = inward
      }
    } else if (reach(baked) <= TAG_ROOM.back) tagHeld = false
    else if (!tagHeld) side = inward
    if (side !== tagSide) tag.dataset.side = tagSide = side
    const out = Math.max(0, Math.min(1, (TAG_ROOM.gone - reach(side)) / (TAG_ROOM.gone - TAG_ROOM.full)))
    const left = Math.min(edge, out * out * (3 - 2 * out))
    if (left <= 0) {
      tag.style.visibility = 'hidden'
      return
    }
    // Whole device pixels, so the letters stay sharp.
    const step = window.devicePixelRatio || 1
    tag.style.visibility = 'visible'
    tag.style.opacity = left.toFixed(3)
    tag.style.transform = `translate(${Math.round(x * step) / step}px, ${Math.round(y * step) / step}px) scale(${(0.8 + 0.2 * left).toFixed(3)})`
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
    if (event.pointerType === 'mouse') pointer = local(event)
    if (!down) {
      if (event.pointerType === 'mouse') read(false)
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
    over = false
    pointer = null
    read(false)
    touched('mouse')
    scheduleIdle()
  }
  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || pressed < 0 || !onScreen) return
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
    draw() // in the same step: setting the size empties the canvas
    return true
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
