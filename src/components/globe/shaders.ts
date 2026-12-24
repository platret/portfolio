// The four small programs of the globe. GLSL ES 3.00 (WebGL 2), no three shader chunks.
//
// There is no camera matrix and no depth buffer. Everything is a point on the unit sphere; the vertex
// shader turns it by the view (uTurn), and writes the perspective by hand:
//   screen = xy * FOCAL / (D - z)     the same line as toScreen() in view.ts and the still picture
// The far side goes away without a depth test: clip z is set so that the clip plane IS the horizon
// plane (z = 1 / D), where the sphere turns away from the eye.
//
// Colours are written as they are (sRGB numbers straight to the canvas) and mixed with plain alpha,
// so a tint here is the same tint as in the still SVG.

import { CAMERA, FOCAL, HORIZON, LIMB_FADE, SYMBOL } from './format.ts'

const f = (value: number) => value.toFixed(8)

const HEAD = /* glsl */ `precision highp float;
precision highp int;
const float D = ${f(CAMERA.distance)};
const float H = ${f(HORIZON)};
const float FOCAL = ${f(FOCAL)};
`

/** A point of the turned sphere in clip space. z is linear in the point, so the GPU cuts triangles exactly at the limb. */
const TO_CLIP = /* glsl */ `
vec4 toClip(vec3 v) {
  float w = D - v.z;
  return vec4(v.xy * FOCAL, w - 2.0 * (v.z - H), w);
}
`

/** Visited shapes: flat colour per place, read from a one-row texture (one texel per place, texel 0 unused). */
export const FILL_VERTEX = /* glsl */ `${HEAD}
in vec3 position;
in float place;
uniform mat3 uTurn;
uniform sampler2D uPalette;
flat out vec4 vColor;
${TO_CLIP}
void main() {
  vColor = texelFetch(uPalette, ivec2(int(place + 0.5), 0), 0);
  gl_Position = toClip(uTurn * position);
}
`

export const FILL_FRAGMENT = /* glsl */ `${HEAD}
flat in vec4 vColor;
out vec4 outColor;
void main() {
  outColor = vColor;
}
`

/** The other land, first pass: only the stencil buffer is written (see engine.ts). */
export const LAND_VERTEX = /* glsl */ `${HEAD}
in vec3 position;
uniform mat3 uTurn;
${TO_CLIP}
void main() {
  gl_Position = toClip(uTurn * position);
}
`

export const LAND_FRAGMENT = /* glsl */ `${HEAD}
out vec4 outColor;
void main() {
  outColor = vec4(0.0);
}
`

/** The other land, second pass: one triangle over the whole canvas, painted where the stencil says land. */
export const COVER_VERTEX = /* glsl */ `${HEAD}
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const COVER_FRAGMENT = /* glsl */ `${HEAD}
uniform vec4 uColor;
out vec4 outColor;
void main() {
  outColor = uColor;
}
`

/**
 * Lines and town symbols: one instanced quad each, laid out on the screen in device pixels, so a
 * width is a width in pixels wherever the line is on the globe.
 *
 * kind.x is the style (STYLE in data.ts): 0 graticule, 1 coast, 2 inner border, 3 limb, 4 town symbol.
 * A symbol's instance carries its own point and the point of the neighbour it must keep clear of.
 */
export const LINE_VERTEX = /* glsl */ `${HEAD}
in vec2 corner;
in vec3 from;
in vec3 to;
in vec2 kind;
uniform mat3 uTurn;
uniform float uHalf;     // half the canvas in device pixels
uniform float uRatio;    // device pixels per CSS pixel
uniform vec4 uColor[4];
uniform float uWidth[4]; // CSS pixels
uniform float uSymbol;   // diameter of a town symbol in CSS pixels
uniform sampler2D uPalette;
out vec4 vColor;
out vec2 vAt;
out vec2 vShape;
flat out float vStyle;

vec2 toPixels(vec3 v) {
  return v.xy * (FOCAL / (D - v.z)) * uHalf;
}

void main() {
  int style = int(kind.x + 0.5);
  vStyle = kind.x;
  vec4 gone = vec4(2.0, 2.0, 2.0, 1.0);

  if (style == 4) {
    vec3 p = uTurn * from;
    // Near the limb a symbol fades and shrinks; behind it there is none (nearLimb() in view.ts).
    float edge = smoothstep(${f(LIMB_FADE.gone)}, ${f(LIMB_FADE.full)}, p.z);
    if (edge <= 0.0) { gl_Position = gone; return; }
    vec2 P = toPixels(p);
    float size = uSymbol * uRatio;
    vec3 q = uTurn * to;
    if (distance(from, to) > 0.0 && q.z > H) {
      // Two symbols that would overlap move apart, each by half (nudge() in view.ts).
      vec2 apart = P - toPixels(q);
      float gap = size * ${f(SYMBOL.gap)};
      float have = length(apart);
      if (have < 0.0001) P.x += gap * 0.5;
      else if (have < gap) P += apart / have * (gap - have) * 0.5;
    }
    float d = size * mix(${f(LIMB_FADE.small)}, 1.0, edge);
    float reach = d * 0.5 + d / 6.0 + 1.0;
    vAt = vec2(corner.x * 2.0 - 1.0, corner.y) * reach;
    vShape = vec2(d, edge);
    vColor = texelFetch(uPalette, ivec2(int(kind.y + 0.5), 0), 0);
    gl_Position = vec4((P + vAt) / uHalf, 0.0, 1.0);
    return;
  }

  // The limb does not turn with the globe.
  vec3 p = style == 3 ? from : uTurn * from;
  vec3 q = style == 3 ? to : uTurn * to;
  float dp = p.z - H;
  float dq = q.z - H;
  if (dp < 0.0 && dq < 0.0) { gl_Position = gone; return; }
  if (dp < 0.0) p = mix(p, q, dp / (dp - dq));
  else if (dq < 0.0) q = mix(q, p, dq / (dq - dp));
  vec2 P = toPixels(p);
  vec2 Q = toPixels(q);
  vec2 along = Q - P;
  float len = length(along);
  along = len > 0.0001 ? along / len : vec2(1.0, 0.0);
  // Never thinner than one device pixel: a hairline holds on a 1x screen too.
  float halfWidth = max(uWidth[style] * uRatio, 1.0) * 0.5;
  float reach = halfWidth + 1.0;
  vAt = vec2(0.0, corner.y * reach);
  vShape = vec2(halfWidth, 1.0);
  vColor = uColor[style];
  // A ragged coast seen edge-on piles its lines into a dark band along the limb. The coast fades
  // over the same last stretch as the town symbols, and the limb stays the one dark line out there.
  if (style == 1) vColor.a *= smoothstep(${f(LIMB_FADE.gone)}, ${f(LIMB_FADE.full)}, mix(p.z, q.z, corner.x));
  gl_Position = vec4((mix(P, Q, corner.x) + vec2(-along.y, along.x) * vAt.y) / uHalf, 0.0, 1.0);
}
`

export const LINE_FRAGMENT = /* glsl */ `${HEAD}
uniform vec3 uPaper;
in vec4 vColor;
in vec2 vAt;
in vec2 vShape;
flat in float vStyle;
out vec4 outColor;
void main() {
  if (vStyle > 3.5) {
    // The town symbol: a ring with a point in it, on a little paper so it reads on ink too.
    float r = length(vAt);
    float d = vShape.x;
    float t = d / 6.0;
    float paper = clamp(d * 0.5 + t + 0.5 - r, 0.0, 1.0);
    float ring = clamp(d * 0.5 + 0.5 - r, 0.0, 1.0) * clamp(r - (d * 0.5 - t) + 0.5, 0.0, 1.0);
    float point = clamp(t + 0.5 - r, 0.0, 1.0);
    outColor = vec4(mix(uPaper, vColor.rgb, max(ring, point)), paper * vShape.y);
  } else {
    outColor = vec4(vColor.rgb, vColor.a * clamp(vShape.x + 0.5 - abs(vAt.y), 0.0, 1.0));
  }
}
`
