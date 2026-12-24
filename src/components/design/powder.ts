// Construct Design · powder-light: the shader and the loop behind PowderLight.tsx, in a file of its own so that no
// page downloads it up front. Its motion is tuned by hand: leave the physics.

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_t;
uniform vec3 u_ptr;   // pointer x, y (0..1) and how present it is
uniform vec3 u_tone, u_ground;
uniform float u_grain;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(13.1, 7.7); a *= .5; }
  return s;
}

void main() {
  float asp = u_res.x / u_res.y;
  vec2 p = (gl_FragCoord.xy / u_res - .5) * vec2(asp, 1.);
  float t = u_t * .1;

  // The lamp rests low and a little off centre; it comes to the pointer.
  vec2 home = vec2(.16 * sin(t * 1.3), -.58 + .05 * cos(t * 1.7));
  vec2 m = (u_ptr.xy - .5) * vec2(asp, 1.);
  vec2 c = mix(home, m, u_ptr.z * .9);

  // Its glow: wide at rest, rounder and tighter in the hand, with an edge
  // torn by slow air.
  vec2 d = p - c;
  d.x *= mix(.55, .9, u_ptr.z);
  float air = fbm(p * 1.7 + vec2(t, -t * .6)) - .5;
  float r = length(d) * (1. + .75 * air);
  float size = mix(.20, .05, u_ptr.z);
  float lum = .92 * exp(-r * r / size) + .2 * exp(-r * 2.4);
  lum = clamp(lum, 0., 1.);

  // The powder: every pixel gets its own speck of noise, re-dealt ten times
  // a second, strongest in the half-lit air around the lamp.
  float seed = fract(floor(u_t * 10.) * .1371) * 97.;
  float g = hash(gl_FragCoord.xy + seed) + hash(floor(gl_FragCoord.xy * .5) + seed * 1.7) - 1.;
  float v = lum + g * u_grain * (.10 + .55 * lum * (1.15 - lum));
  v = clamp(v, 0., 1.);

  vec3 hot = mix(u_tone, vec3(1.), .82);
  vec3 col = mix(u_ground, u_tone, smoothstep(.02, .72, v));
  col = mix(col, hot, smoothstep(.74, 1.02, v));
  gl_FragColor = vec4(col, 1.);
}
`;

/* ---------------------------------------------------------------- runtime
   The small WebGL loop this background runs on: one triangle that covers the
   box, one fragment shader. It draws 30 frames a second at no more than 1.5×
   pixel density, only while the box is on screen and the tab is visible;
   holds one still frame under reduced motion; leaves the CSS gradient behind
   the canvas showing if WebGL is refused or lost; and gives its context back
   when the component unmounts. PowderLight.tsx calls run() when the box comes
   near the screen: the context and one frame are made then, so the picture is
   already there when the box scrolls in. */
type Uniform = number | readonly number[];
// Canvases whose context was handed back, and the handle that can ask for it again.
const released = new WeakMap<HTMLCanvasElement, WEBGL_lose_context>();
export type Frame = { speed: number; uniforms: Record<string, Uniform> };

export type Powder = ReturnType<typeof run>;

export function run(el: HTMLElement, cv: HTMLCanvasElement, read: () => Frame, still: number) {
  let gl: WebGLRenderingContext | null = null;
  let prog: WebGLProgram | null = null;
  let buf: WebGLBuffer | null = null;
  const loc = new Map<string, WebGLUniformLocation | null>();
  let raf = 0;
  let last = 0;
  let clock = still; // seconds of motion; only advances while running
  let seen = false;
  let refused = false;
  // The pointer in 0…1 of the box (y up), eased. `on` is how present it is.
  const p = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0, on: 0, onT: 0 };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const build = () => {
    try {
      gl = cv.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power" });
    } catch {
      gl = null;
    }
    const g = gl;
    if (!g) return false;
    if (g.isContextLost()) {
      // This canvas was used before and gave its context back (React re-ran
      // the effect on the same element): ask for it again and wait.
      gl = null;
      try {
        const ext = released.get(cv);
        if (!ext) return null; // the browser took it: it says "webglcontextrestored" when it is back
        released.delete(cv);
        ext.restoreContext(); // "webglcontextrestored" brings us back here
        return null;
      } catch {
        return false;
      }
    }
    const compile = (type: number, src: string) => {
      const s = g.createShader(type);
      if (!s) return null;
      g.shaderSource(s, src);
      g.compileShader(s);
      if (g.getShaderParameter(s, g.COMPILE_STATUS)) return s;
      console.warn(g.getShaderInfoLog(s));
      return null;
    };
    const vs = compile(g.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}");
    const fs = compile(g.FRAGMENT_SHADER, FRAG);
    prog = g.createProgram();
    if (!vs || !fs || !prog) return false;
    g.attachShader(prog, vs);
    g.attachShader(prog, fs);
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
    g.useProgram(prog);
    buf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(prog, "a");
    g.enableVertexAttribArray(a);
    g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    loc.clear();
    return true;
  };

  const set = (name: string, v: Uniform) => {
    if (!gl || !prog) return;
    let l = loc.get(name);
    if (l === undefined) loc.set(name, (l = gl.getUniformLocation(prog, name)));
    if (!l) return;
    if (typeof v === "number") gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };

  const draw = () => {
    if (!gl) return;
    const f = read();
    set("u_res", [cv.width, cv.height]);
    set("u_t", clock);
    set("u_ptr", [p.x, p.y, p.on]);
    set("u_vel", [p.vx, p.vy]);
    set("u_dpr", cv.width / Math.max(1, el.clientWidth));
    for (const k in f.uniforms) set(k, f.uniforms[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    cv.dataset.on = "1";
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 31) return; // 30 frames a second is plenty for a background
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt * read().speed;
    const e = 1 - Math.exp(-dt * 7);
    const x0 = p.x;
    const y0 = p.y;
    p.x += (p.tx - p.x) * e;
    p.y += (p.ty - p.y) * e;
    p.vx += ((p.x - x0) / dt - p.vx) * e;
    p.vy += ((p.y - y0) / dt - p.vy) * e;
    p.on += (p.onT - p.on) * (1 - Math.exp(-dt * (p.onT > p.on ? 6 : 2.2)));
    draw();
  };

  const size = () => {
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(el.clientWidth * d));
    const h = Math.max(1, Math.round(el.clientHeight * d));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl?.viewport(0, 0, w, h);
    if (!raf) draw();
  };

  // Run only when it can be seen; until then, and with reduced motion, hold one frame.
  const sync = () => {
    if (!gl && !refused) {
      const ok = build();
      if (ok) size();
      else {
        if (ok === false) refused = true; // the CSS gradient stays
        gl = null;
      }
    }
    const go = seen && !document.hidden && !motion.matches && !!gl;
    if (go && !raf) {
      last = performance.now() - 34;
      raf = requestAnimationFrame(frame);
    } else if (!go && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!raf) draw();
  };

  const aim = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    p.tx = (e.clientX - r.left) / Math.max(1, r.width);
    p.ty = 1 - (e.clientY - r.top) / Math.max(1, r.height);
    if (p.on < 0.02 || !raf) {
      p.x = p.tx; // arrive where the pointer is, not from the middle
      p.y = p.ty;
    }
    p.onT = 1;
    if (!raf) {
      p.on = 1;
      draw();
    }
  };
  const away = () => {
    p.onT = 0;
    if (!raf) {
      p.on = 0;
      draw();
    }
  };
  const up = (e: PointerEvent) => e.pointerType === "touch" && away();
  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
    gl = null;
    delete cv.dataset.on;
  };
  const back = () => sync();

  const ro = new ResizeObserver(size);
  ro.observe(el);
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    sync();
  });
  io.observe(el);
  motion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  el.addEventListener("pointermove", aim);
  el.addEventListener("pointerdown", aim);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointerleave", away);
  el.addEventListener("pointercancel", away);
  cv.addEventListener("webglcontextlost", lost);
  cv.addEventListener("webglcontextrestored", back);

  return {
    /** Repaint once (a prop changed while it is holding still). */
    redraw: () => {
      if (!raf) draw();
    },
    stop: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      el.removeEventListener("pointermove", aim);
      el.removeEventListener("pointerdown", aim);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointerleave", away);
      el.removeEventListener("pointercancel", away);
      cv.removeEventListener("webglcontextlost", lost);
      cv.removeEventListener("webglcontextrestored", back);
      if (gl) {
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
        // Hand the context back now, not at garbage collection. (Accepting
        // the loss is what lets a later mount on this element restore it.)
        cv.addEventListener("webglcontextlost", (e) => e.preventDefault(), { once: true });
        const ext = gl.getExtension("WEBGL_lose_context");
        if (ext) {
          released.set(cv, ext);
          ext.loseContext();
        }
        gl = null;
        delete cv.dataset.on;
      }
    },
  };
}
