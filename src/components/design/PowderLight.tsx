"use client";
// Construct Design · powder-light. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=powder-light

/**
 * POWDER LIGHT
 *
 * A grain gradient: one lamp glowing through a room full of fine powder. It
 * rests low in the frame, breathing, its edge torn by slow air; the grain
 * shimmers like film. Bring the pointer in and the lamp comes to you and
 * tightens into a hot core, then drifts home when you leave.
 *
 * It is a background: it fills its parent (width and height 100%), and
 * anything you pass as children sits on top of it.
 *
 * Two files, React only: this one holds the place, the still picture and the
 * children; powder.ts holds the shader and its loop.
 *
 *   <section style={{ position: "relative", height: 560 }}>
 *     <PowderLight tone="#2f6bff">
 *       <h1>Your headline</h1>
 *     </PowderLight>
 *   </section>
 *
 * Props
 *   tone      the colour of the light                     "#2f6bff"
 *   ground    the dark it glows in                        "#06070b"
 *   grain     how much powder is in the air, 0…1          0.6
 *   speed     how fast it breathes; 0 holds it still      1
 *   label     if given, it is announced as an image; without it the
 *             background is hidden from screen readers (it is decoration)
 *   children  what sits on top
 *
 * Drawn with one WebGL fragment shader (no library), which is downloaded and
 * started only when the box comes within a screen of the visitor. 30 frames a
 * second, 1.5× pixel density at most, paused off screen and in a hidden tab.
 * If WebGL is refused or the download fails, a still CSS gradient in the same
 * colours stays.
 * Reduced motion: one still frame, grain frozen; the lamp still follows the
 * pointer, without easing.
 */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Frame, Powder } from "./powder.ts";

/** How far ahead of the screen it starts: one screen above and below, like the globe. */
const NEAR = "100% 0px";

type Props = {
  tone?: string;
  ground?: string;
  grain?: number;
  speed?: number;
  label?: string;
  children?: ReactNode;
};

export default function PowderLight({ tone = "#2f6bff", ground = "#06070b", grain = 0.6, speed = 1, label, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // What the loop reads on every frame, so a prop change never restarts it.
  const live = useRef<Frame>({ speed, uniforms: {} });
  live.current = {
    speed,
    uniforms: { u_tone: rgb(tone, "#2f6bff"), u_ground: rgb(ground, "#06070b"), u_grain: Math.min(1, Math.max(0, grain)) },
  };
  const scene = useRef<Powder | null>(null);

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    let gone = false;
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        import("./powder.ts").then(
          ({ run }) => {
            if (!gone) scene.current = run(el, cv, () => live.current, 6);
          },
          () => {}, // it did not arrive: the still picture stays
        );
      },
      { rootMargin: NEAR },
    );
    near.observe(el);
    return () => {
      gone = true;
      near.disconnect();
      scene.current?.stop();
      scene.current = null;
    };
  }, []);
  useEffect(() => scene.current?.redraw());

  // The still picture behind the canvas: what shows before the first frame,
  // and for good if WebGL is refused.
  const still = `radial-gradient(95% 80% at 50% 108%, color-mix(in srgb, ${tone} 25%, #fff) 0%, ${tone} 34%, transparent 78%), ${ground}`;

  return (
    <>
      <style>{css}</style>
      <div
        ref={box}
        className="pl"
        style={{ "--pl-still": still } as CSSProperties}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label || children ? undefined : true}
      >
        <canvas ref={canvas} className="pl-canvas" aria-hidden />
        {children ? <div className="pl-over">{children}</div> : null}
      </div>
    </>
  );
}

/** "#1fb89a" → [r, g, b] in 0…1. Anything unreadable becomes the fallback. */
function rgb(hex: string, fallback: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim()) ?? /^#?([0-9a-f]{6})$/i.exec(fallback);
  let s = m ? m[1] : "ffffff";
  if (s.length === 3) s = s.replace(/./g, "$&$&");
  const n = parseInt(s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const css = `
.pl {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 120px;
  overflow: hidden;
  isolation: isolate;
  background: var(--pl-still);
}
.pl-canvas {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  display: block;
  opacity: 0;
  transition: opacity .5s ease;
}
.pl-canvas[data-on="1"] { opacity: 1; }
.pl-over { position: relative; z-index: 1; width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) { .pl-canvas { transition: none; } }
`;
