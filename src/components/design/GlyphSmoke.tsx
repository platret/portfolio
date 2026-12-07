"use client";
// Construct Design · glyph-smoke. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=glyph-smoke

/**
 * GLYPH SMOKE
 *
 * An ASCII field: smoke, set in type. A slow plume turns over itself across
 * a grid of monospace characters, thin air as dots and commas, thick smoke
 * as # and @. Bring the pointer in and you are a match: the characters
 * under you catch, in colour, and the heat rises off your path, curling and
 * cooling back to grey as it climbs.
 *
 * It is a background: it fills its parent (width and height 100%), and
 * anything you pass as children sits on top of it.
 *
 * One file, React only. Paste it anywhere in a React 18+ project.
 *
 *   <section style={{ position: "relative", height: 560 }}>
 *     <GlyphSmoke tone="#c4f24a" size={13}>
 *       <h1>Your headline</h1>
 *     </GlyphSmoke>
 *   </section>
 *
 * Props
 *   tone      the colour of the heat                      "#c4f24a"
 *   ink       the colour of the smoke                     "#9a9da6"
 *   ground    the colour behind it                        "#0b0b0d"
 *   size      the type size, in px                        13
 *   speed     how fast the smoke turns; 0 holds it still  1
 *   glyphs    the characters, thinnest to thickest        " .,:;~+=*xX#%@"
 *   label     if given, it is announced as an image; without it the
 *             background is hidden from screen readers (it is decoration)
 *   children  what sits on top
 *
 * Drawn on a 2D canvas (type is what a canvas does and a shader does not),
 * 1.5× pixel density at most, paused off screen and in a hidden tab. The
 * characters are re-set 15 times a second, which is what makes it read as
 * type and not as video.
 * Reduced motion: one still frame; the characters under the pointer still
 * light up, but nothing rises.
 */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = {
  tone?: string;
  ink?: string;
  ground?: string;
  size?: number;
  speed?: number;
  glyphs?: string;
  label?: string;
  children?: ReactNode;
};

const LEVELS = 5; // shades of ink, and of heat

export default function GlyphSmoke({
  tone = "#c4f24a",
  ink = "#9a9da6",
  ground = "#0b0b0d",
  size = 13,
  speed = 1,
  glyphs = " .,:;~+=*xX#%@",
  label,
  children,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // What the loop reads on every frame, so a prop change never restarts it.
  const live = useRef({ tone, ink, size, speed, glyphs });
  live.current = { tone, ink, size: Math.max(7, Math.min(40, size)), speed, glyphs: glyphs.length > 1 ? glyphs : " .:+#@" };
  const redraw = useRef(() => {});

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let clock = 30; // seconds of smoke; only advances while running
    let seen = false;
    let cols = 0;
    let rows = 0;
    let cw = 8;
    let ch = 15;
    let heat = new Float32Array(0);
    let next = new Float32Array(0);
    const p = { c: -1, r: -1, in: false };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Smooth noise, 0…1.
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x: number, y: number) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let fx = x - xi;
      let fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const a = hash(xi, yi);
      const b = hash(xi + 1, yi);
      const c = hash(xi, yi + 1);
      const d = hash(xi + 1, yi + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    // How thick the smoke is at a cell: noise pulled through itself, climbing.
    const smoke = (c: number, r: number, t: number) => {
      const x = (c * cw) / 150;
      const y = (r * ch) / 150;
      const wx = noise(x * 1.3 + 3.1, y * 1.3 + t * 0.35) - 0.5;
      const wy = noise(x * 1.3 - 7.7, y * 1.3 + t * 0.3 + 9.2) - 0.5;
      const n = 0.68 * noise(x * 1.9 + wx * 2.6 + t * 0.07, y * 1.9 + wy * 2.6 + t * 0.5) + 0.32 * noise(x * 4.3 - wx * 2, y * 4.3 + t * 0.85);
      const k = (n - 0.4) / 0.4;
      return k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
    };

    const fit = () => {
      const { size } = live.current;
      cw = size * 0.64;
      ch = size * 1.18;
      const c = Math.ceil(w / cw) + 1;
      const r = Math.ceil(h / ch) + 1;
      if (c === cols && r === rows) return;
      cols = c;
      rows = r;
      heat = new Float32Array(cols * rows);
      next = new Float32Array(cols * rows);
    };

    // The match: heat goes in under the pointer…
    const strike = (amount: number) => {
      if (!p.in) return;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -3; dc <= 3; dc++) {
          const c = p.c + dc;
          const r = p.r + dr;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const d = Math.hypot(dc * 0.62, dr);
          const k = Math.max(0, 1 - d / 2.4);
          heat[r * cols + c] = Math.min(1.25, heat[r * cols + c] + k * amount);
        }
      }
    };
    // …and rises: every cell takes most of the heat of the cell below it
    // (nudged left or right by the air), and loses a little.
    const rise = (t: number) => {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lean = noise(c * 0.21 + t * 0.6, r * 0.21 - t * 0.4) > 0.5 ? 1 : -1;
          const below = r + 1 < rows ? heat[(r + 1) * cols + Math.min(cols - 1, Math.max(0, c + lean))] : 0;
          const side = heat[r * cols + Math.min(cols - 1, Math.max(0, c - lean))];
          next[r * cols + c] = (heat[r * cols + c] * 0.36 + below * 0.54 + side * 0.08) * 0.985;
        }
      }
      const swap = heat;
      heat = next;
      next = swap;
    };

    const draw = () => {
      const { tone, ink, size, glyphs } = live.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = `500 ${size}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const last = glyphs.length - 1;
      // Sort the cells into a few shades first, so the canvas changes
      // colour ten times a frame instead of two thousand.
      const cool: number[][] = Array.from({ length: LEVELS }, () => []);
      const hot: number[][] = Array.from({ length: LEVELS }, () => []);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const s = smoke(c, r, clock);
          const q = Math.min(1, heat[r * cols + c]);
          const v = Math.min(1, s + q * 0.9);
          const g = Math.round(v * last);
          if (g <= 0) continue;
          const shade = Math.min(LEVELS - 1, Math.floor((q > 0.12 ? q : v) * LEVELS));
          (q > 0.12 ? hot : cool)[shade].push(c, r, g);
        }
      }
      for (let pass = 0; pass < 2; pass++) {
        const set = pass ? hot : cool;
        ctx.fillStyle = pass ? tone : ink;
        for (let l = 0; l < LEVELS; l++) {
          const cells = set[l];
          if (!cells.length) continue;
          ctx.globalAlpha = pass ? 0.45 + (0.55 * (l + 1)) / LEVELS : 0.22 + (0.68 * (l + 1)) / LEVELS;
          for (let i = 0; i < cells.length; i += 3) ctx.fillText(glyphs[cells[i + 2]], (cells[i] + 0.5) * cw, (cells[i + 1] + 0.5) * ch);
        }
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 64) return; // re-set the type 15 times a second
      const dt = Math.min(0.12, (now - last) / 1000);
      last = now;
      clock += dt * live.current.speed;
      fit();
      strike(0.55);
      rise(clock);
      draw();
    };

    const size = () => {
      dpr = Math.min((window.matchMedia?.("(pointer: coarse)").matches ? 1 : 1.5), window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      fit();
      if (!raf) draw();
    };

    // Run only when it can be seen; with reduced motion, draw on demand.
    const sync = () => {
      const go = seen && !document.hidden && !motion.matches;
      if (go && !raf) {
        last = performance.now() - 70;
        raf = requestAnimationFrame(frame);
      } else if (!go && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!raf) {
        heat.fill(0);
        draw();
      }
    };

    const aim = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      p.c = Math.floor((((e.clientX - r.left) / Math.max(1, r.width)) * w) / cw);
      p.r = Math.floor((((e.clientY - r.top) / Math.max(1, r.height)) * h) / ch);
      p.in = true;
      if (raf) strike(0.3); // a fast stroke still leaves an unbroken trail
      else {
        heat.fill(0);
        strike(1);
        draw();
      }
    };
    const away = () => {
      p.in = false;
      if (!raf) {
        heat.fill(0);
        draw();
      }
    };
    const up = (e: PointerEvent) => e.pointerType === "touch" && away();

    redraw.current = () => {
      fit();
      if (!raf) draw();
    };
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
    size();

    return () => {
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
    };
  }, []);
  useEffect(() => redraw.current());

  return (
    <>
      <style>{css}</style>
      <div
        ref={box}
        className="gs"
        style={{ "--gs-ground": ground } as CSSProperties}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label || children ? undefined : true}
      >
        <canvas ref={canvas} className="gs-canvas" aria-hidden />
        {children ? <div className="gs-over">{children}</div> : null}
      </div>
    </>
  );
}

const css = `
.gs {
  --gs-ground: #0b0b0d;
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 120px;
  overflow: hidden;
  isolation: isolate;
  background: var(--gs-ground);
}
.gs-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.gs-over { position: relative; z-index: 1; width: 100%; height: 100%; }
`;
