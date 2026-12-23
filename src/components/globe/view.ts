// The view maths, shared by the bake (the still picture, the tag positions) and the engine
// (tags, hit testing). Pure TypeScript: no DOM, no three.
//
// A view is two angles: yaw turns the globe around its axis, pitch tips it towards the eye.
// The middle of the view is lon = -yaw, lat = pitch; north stays up.

import { CAMERA, FOCAL, HORIZON, LIMB_FADE } from './format.ts'

export const RAD = Math.PI / 180

/** [lon, lat] in degrees -> a point on the unit sphere (north +Y, lon 0 on +Z, east +X). */
export function toSphere(lon: number, lat: number, out: number[] | Float32Array = [0, 0, 0], at = 0) {
  const c = Math.cos(lat * RAD)
  out[at] = c * Math.sin(lon * RAD)
  out[at + 1] = Math.sin(lat * RAD)
  out[at + 2] = c * Math.cos(lon * RAD)
  return out
}

/** A point on the sphere -> where it is for the eye: x right, y up, z towards the eye. */
export function toView(x: number, y: number, z: number, yaw: number, pitch: number, out: number[] = [0, 0, 0]) {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  out[0] = x1
  out[1] = y * cp - z1 * sp
  out[2] = y * sp + z1 * cp
  return out
}

/** Is a point in view space on the near side of the limb? */
export const isFront = (viewZ: number) => viewZ >= HORIZON

/** How much of a town symbol or a tag is left at this depth: 1 well inside the disc, 0 at the limb and behind it. */
export function nearLimb(viewZ: number) {
  const t = Math.max(0, Math.min(1, (viewZ - LIMB_FADE.gone) / (LIMB_FADE.full - LIMB_FADE.gone)))
  return t * t * (3 - 2 * t)
}

/** View space -> CSS pixels in a box `size` wide (y down). Only meaningful for points on the near side. */
export function toScreen(view: ArrayLike<number>, size: number, out: number[] = [0, 0]) {
  const k = ((size / 2) * FOCAL) / (CAMERA.distance - view[2])
  out[0] = size / 2 + view[0] * k
  out[1] = size / 2 - view[1] * k
  return out
}

/** [lon, lat] -> CSS pixels, plus the depth: [x, y, viewZ]. */
export function project(lon: number, lat: number, yaw: number, pitch: number, size: number): [number, number, number] {
  const s = toSphere(lon, lat)
  const v = toView(s[0], s[1], s[2], yaw, pitch)
  const p = toScreen(v, size)
  return [p[0], p[1], v[2]]
}

/** CSS pixels in the box -> the [lon, lat] under them, or null off the globe. */
export function fromScreen(px: number, py: number, size: number, yaw: number, pitch: number): [number, number] | null {
  // A ray from the eye through the pixel, cut with the unit sphere (closed form, nearest hit).
  const dx = (px - size / 2) / ((size / 2) * FOCAL)
  const dy = -(py - size / 2) / ((size / 2) * FOCAL)
  const D = CAMERA.distance
  // Points on the ray: (dx t, dy t, D - t). |p| = 1.
  const a = dx * dx + dy * dy + 1
  const under = D * D - a * (D * D - 1)
  if (under < 0) return null
  const t = (D - Math.sqrt(under)) / a
  const vx = dx * t
  const vy = dy * t
  const vz = D - t
  // Undo the pitch, then the yaw.
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const y = vy * cp + vz * sp
  const z1 = -vy * sp + vz * cp
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const x = vx * cy - z1 * sy
  const z = vx * sy + z1 * cy
  return [Math.atan2(x, z) / RAD, Math.asin(Math.max(-1, Math.min(1, y))) / RAD]
}

/**
 * Two town symbols that would overlap are pushed apart along the line between them, each by
 * half of what is missing. Returns the shift for the first of the two, in pixels.
 * The same rule runs in the vertex shader (shaders.ts) and in the still picture.
 */
export function nudge(ax: number, ay: number, bx: number, by: number, minGap: number): [number, number] {
  const dx = ax - bx
  const dy = ay - by
  const d = Math.hypot(dx, dy)
  if (d >= minGap) return [0, 0]
  if (d < 1e-6) return [minGap / 2, 0]
  const push = (minGap - d) / 2 / d
  return [dx * push, dy * push]
}
