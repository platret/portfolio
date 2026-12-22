// Runs inside the page that scripts/og.ts opens, not in the site. Draws the site's share card:
// the name in the home page's capitals, with Alex's mark (the Blade) in chrome as its first letter.
// The mark is a real 3D object, raymarched once at four times the size: its outline is the path of
// public/favicon.svg, and the chrome reflects a studio above it and the orange page below.
//
//   drawSiteCard({ path, ground, ink, name: 'lex', width: 1200, height: 630 })
//
// Needs one canvas in the page, #card.

const SCALE = 4 // a power of two, the card is shrunk by halves
const FACE = '"Inter Tight"'
const MARGIN = 46
const FOOT = 584 // the line the letters stand on
const GAP = 12 // between the mark and the next letter
const TRACK = -0.05 // em
const LIFT = 0.3 // how far the mark floats over the page, in mark radii
const TURN = { lean: 0.42, towards: -0.6 } // radians: how far it leans, and in which direction

/** The corners of an SVG path made of absolute M, L, H and V, centred on 0 and at most 1 from it. */
function corners(path) {
  const points = []
  let x = 0
  let y = 0
  for (const [, command, rest] of path.matchAll(/([MLHV])([^A-Za-z]*)/g)) {
    const n = rest.trim().split(/[\s,]+/).map(Number)
    if (command === 'H') points.push([(x = n[0]), y])
    else if (command === 'V') points.push([x, (y = n[0])])
    else for (let i = 0; i < n.length; i += 2) points.push([(x = n[i]), (y = n[i + 1])])
  }
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const r = Math.max(...points.map((p) => Math.hypot(p[0] - cx, p[1] - cy)))
  return points.map((p) => [(p[0] - cx) / r, (p[1] - cy) / r])
}

/** Object to world, row by row: a lean of `lean` towards the direction `towards`, no spin. */
function turned({ lean, towards }) {
  const [c, s, ct, st] = [Math.cos(towards), Math.sin(towards), Math.cos(lean), Math.sin(lean)]
  return [c * c + s * s * ct, c * s * (1 - ct), s * st, c * s * (1 - ct), s * s + c * c * ct, -c * st, -s * st, c * st, ct]
}

const fragment = (points) => `precision highp float;
uniform vec2 uRes, uC; uniform float uR, uH; uniform mat3 uM; uniform sampler2D uPage;
const float EDGE = .035, RISE = .13, BEVEL = .16;
void side(vec2 p, vec2 a, vec2 b, inout float d, inout float s) {
  vec2 e = b - a, w = p - a, q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
  d = min(d, dot(q, q));
  bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
  if (all(c) || all(not(c))) s = -s;
}
float outline(vec2 p) {
  float d = 1e9, s = 1.;
  ${points
    .map((a, i) => {
      const b = points[(i + points.length - 1) % points.length]
      return `side(p, vec2(${a.map((v) => v.toFixed(5))}), vec2(${b.map((v) => v.toFixed(5))}), d, s);`
    })
    .join('\n  ')}
  return s * sqrt(d);
}
// The mark as a cushion: straight sides, then a rounded slope that rises to a ridge.
float map(vec3 world) {
  vec3 p = uM * world;
  float d = outline(p.xy), k = 1. - clamp(-d / BEVEL, 0., 1.);
  float top = EDGE + RISE * (1. - k * k);
  return (d > 0. ? length(vec2(d, max(abs(p.z) - EDGE, 0.))) : max(d, (abs(p.z) - top) * .5)) * .8;
}
vec3 normal(vec3 p) {
  vec2 e = vec2(1., -1.) * .0022;
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}
vec3 light(vec3 r, vec3 p) {
  float e = r.z;
  vec3 dark = vec3(.035, .028, .024);
  vec3 sky = mix(vec3(.50, .51, .55), vec3(.97, .975, .99), smoothstep(.05, .8, e));
  sky += vec3(.5) * smoothstep(.70, .86, dot(r, vec3(-.5498, -.6198, .5598)));
  sky *= 1. - .92 * smoothstep(.86, .93, dot(r, vec3(.7836, .1206, .6094)));
  sky *= 1. - .85 * smoothstep(.93, .97, dot(r, vec3(-.2504, .7512, .6109)));
  sky = mix(dark, sky, smoothstep(.0, .2, e));
  vec2 at = p.xy + r.xy * (-uH - p.z) / min(r.z, -.02);
  vec3 page = texture2D(uPage, clamp((uC + at * uR) / uRes, 0., 1.)).rgb * mix(.12, .8, smoothstep(.0, 1.1, length(at - p.xy)));
  return e > 0. ? sky : mix(dark, page, smoothstep(0., -.16, e));
}
void main() {
  vec2 q = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uC) / uR;
  gl_FragColor = vec4(0.);
  if (dot(q, q) > 1.4) return;
  vec3 ro = vec3(0., 0., 6.), rd = normalize(vec3(q, -6.));
  float t = 4.6;
  for (int i = 0; i < 260; i++) {
    float d = map(ro + rd * t);
    if (d < .0006) {
      vec3 p = ro + rd * t, n = normal(p);
      vec3 col = light(reflect(rd, n), p);
      col *= mix(.5, 1., clamp(map(p + n * .08) / .064, 0., 1.));
      gl_FragColor = vec4(min(col, 1.) * vec3(.97, .975, .985), 1.);
      return;
    }
    t += max(d, .0008);
    if (t > 7.4) return;
  }
}`

function drawChrome(canvas, page, points, turn, at) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true })
  if (!gl) throw new Error('No WebGL in this browser')
  const program = gl.createProgram()
  const sources = [
    [gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'],
    [gl.FRAGMENT_SHADER, fragment(points)],
  ]
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page)

  const uniform = (name) => gl.getUniformLocation(program, name)
  gl.uniform2f(uniform('uRes'), canvas.width, canvas.height)
  gl.uniform2f(uniform('uC'), at.x * SCALE, at.y * SCALE)
  gl.uniform1f(uniform('uR'), at.r * SCALE)
  gl.uniform1f(uniform('uH'), LIFT)
  gl.uniformMatrix3fv(uniform('uM'), false, turn) // rows handed over as columns: world to object
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.finish()
}

// With `clear` only the name itself is left on the canvas: no ground, so it can stand on the live page
// (scripts/name.ts). The chrome still mirrors the orange it will stand on.
window.drawSiteCard = async ({ path, ground, ink, name, width, height, clear = false }) => {
  await document.fonts.load(`700 100px ${FACE}`)
  const canvas = (scale) => Object.assign(document.createElement('canvas'), { width: width * scale, height: height * scale })
  const page = canvas(SCALE) // ground, shadow and letters
  const chrome = canvas(SCALE) // the mark
  const c = page.getContext('2d')
  c.scale(SCALE, SCALE)

  // Fit the mark and the letters to the width at one cap height.
  const points = corners(path)
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const markRatio = (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys))
  const type = (size) => {
    c.font = `700 ${size}px ${FACE}`
    c.letterSpacing = `${TRACK * size}px`
    const m = c.measureText(name)
    return { left: m.actualBoundingBoxLeft, width: m.actualBoundingBoxRight + m.actualBoundingBoxLeft, cap: c.measureText('E').actualBoundingBoxAscent }
  }
  const probe = type(1000)
  const cap = (width - MARGIN * 2 - GAP) / (markRatio + probe.width / probe.cap)
  const letters = type((1000 * cap) / probe.cap)
  const r = cap / (Math.max(...ys) - Math.min(...ys))
  const at = { x: MARGIN + (cap * markRatio) / 2, y: FOOT - cap / 2, r }
  const turn = turned(TURN)

  c.fillStyle = ground
  c.fillRect(0, 0, width, height)
  c.fillStyle = ink
  c.fillText(name, width - MARGIN - letters.width + letters.left, FOOT)

  // The shadow, down and to the right: a tight one near the mark and a wide one further off.
  const cast = (distance, blur, alpha, mode = 'multiply') => {
    c.save()
    c.globalCompositeOperation = mode
    c.filter = `blur(${blur * SCALE}px)`
    c.fillStyle = `rgba(70, 8, 0, ${alpha})`
    c.beginPath()
    for (const [px, py] of points) {
      const z = turn[6] * px + turn[7] * py + distance
      c.lineTo(at.x + (turn[0] * px + turn[1] * py + z * 0.3) * r, at.y + (turn[3] * px + turn[4] * py + z * 0.4) * r)
    }
    c.fill()
    c.restore()
  }
  cast(0.5, 16, 0.5)
  cast(0.24, 6, 0.55)

  drawChrome(chrome, page, points, turn, at)
  if (clear) {
    // On nothing there is no colour to multiply with, so the shadow is laid down in the shade it makes on the orange,
    // and the letters, which stay black under it, go on top.
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, page.width, page.height)
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    cast(0.5, 16, 0.5, 'source-over')
    cast(0.24, 6, 0.55, 'source-over')
    c.fillStyle = ink
    c.fillText(name, width - MARGIN - letters.width + letters.left, FOOT)
  }
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.drawImage(chrome, 0, 0)

  // Shrink by halves, so every pixel is the average of all the ones it stands for and no edge is jagged.
  let from = page
  for (let scale = SCALE / 2; scale >= 1; scale /= 2) {
    const half = canvas(scale)
    half.getContext('2d').drawImage(from, 0, 0, half.width, half.height)
    from = half
  }
  const card = Object.assign(document.querySelector('#card'), { width, height })
  card.getContext('2d').drawImage(from, 0, 0)
}
