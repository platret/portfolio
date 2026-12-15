"use client";
// Construct Design · award-seal. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=award-seal

/**
 * AWARD SEAL
 *
 * A round seal: a line of text set on a circle, turning slowly, inside a
 * hairline ring, and a coil of thin rings breathing in the middle, turning
 * the other way. Point at it and it leans toward the pointer and turns
 * faster. Press it (or Enter, Space) and it takes one fast turn, ticking as
 * each word passes the top, then settles back into its slow turn. Left
 * alone, it takes that turn by itself now and then, silently.
 *
 * One file, React only. Paste it anywhere in a React 18+ project.
 *
 *   <AwardSeal text={["Site of the year", "2026", "Jury prize"]} />
 *
 * Props
 *   text      the words on the circle; a dot is set between them      ["Indaco", "Art direction", "Since 2014"]
 *   size      the seal's diameter, in px                               250
 *   tone      the colour of the line work                              "#eef3f9"
 *   speed     the slow turn, in degrees a second                       14
 *   label     what a screen reader hears                               "Award seal"
 *   onPress   called when it is pressed
 *   sound     a tick as each word passes the top of a fast turn        true
 *   autoplay  takes a turn by itself while nobody is on it;
 *             set false in your app                                    true
 *
 * Keyboard: Tab to the seal, Enter or Space turns it.
 * Reduced motion: it holds still; a press still calls onPress.
 */

import { useCallback, useEffect, useId, useRef, type CSSProperties } from "react";

type Props = {
  text?: string[];
  size?: number;
  tone?: string;
  speed?: number;
  label?: string;
  onPress?: () => void;
  sound?: boolean;
  autoplay?: boolean;
};

/* ------------------------------------------------------------------ sound
   A tiny synthesized tick. Silent when `sound` is false, when the page is
   muted (html[data-cd-mute="1"]) and until the visitor has touched the page.
   To make the block silent for good, delete this hook and its calls. */
function useTick(on: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return useCallback(
    (f: number, gain = 0.05) => {
      if (!on || typeof window === "undefined") return;
      if (document.documentElement.dataset.cdMute === "1") return;
      const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const a = (ctx.current ??= new AC());
        if (a.state === "suspended") void a.resume();
        const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.035);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        o.connect(g).connect(a.destination);
        o.start(t);
        o.stop(t + 0.05);
      } catch {
        /* no sound, no harm */
      }
    },
    [on],
  );
}

const WORDS = ["Indaco", "Art direction", "Since 2014"];
const RINGS = [0, 1, 2, 3, 4];

export default function AwardSeal({
  text = WORDS,
  size = 250,
  tone = "#eef3f9",
  speed = 14,
  label = "Award seal",
  onPress,
  sound = true,
  autoplay = true,
}: Props) {
  const root = useRef<HTMLButtonElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const tick = useTick(sound);
  const live = useRef({ speed, autoplay, n: Math.max(1, text.length), tick });
  live.current = { speed, autoplay, n: Math.max(1, text.length), tick };
  /** a press adds this much speed, in degrees a second; loud = it ticks */
  const kick = useRef<(loud: boolean) => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ring = el.querySelector<SVGElement>(".aws-text"), coil = el.querySelector<SVGElement>(".aws-coil");
    const loops = Array.from(el.querySelectorAll<SVGEllipseElement>(".aws-coil ellipse"));
    let a = 0, extra = 0, hover = 0, over = false, loud = false;
    let tx = 0, ty = 0, px = 0, py = 0;
    let idle = 0, lastStep = 0, T = 0;
    kick.current = (l) => { extra = Math.max(extra, 620); loud = l; idle = 0; };
    const frame = (dt: number) => {
      const L = live.current, s = dt / 1000;
      T += s;
      hover += ((over ? 1 : 0) - hover) * (1 - Math.exp(-dt / 220));
      extra *= Math.exp(-dt / 520);
      if (extra < 4) { extra = 0; loud = false; }
      const v = L.speed * (1 + hover * 3.2) + extra;
      a = (a + v * s) % 360;
      // a tick as each word passes the top
      const step = Math.floor((a / 360) * L.n);
      if (step !== lastStep) { lastStep = step; if (loud && extra > 40) L.tick(1250 + Math.min(700, extra), 0.02 + Math.min(0.03, extra / 16000)); }
      // by itself: a turn every few seconds while nobody is on it
      if (L.autoplay && !over) { idle += s; if (idle > 5.2) { idle = 0; extra = 520; loud = false; } }
      px += (tx - px) * (1 - Math.exp(-dt / 140)); py += (ty - py) * (1 - Math.exp(-dt / 140));
      if (ring) ring.style.transform = `rotate(${a.toFixed(2)}deg)`;
      if (coil) coil.style.transform = `rotate(${(-a * 1.35).toFixed(2)}deg)`;
      for (let i = 0; i < loops.length; i++) {
        const w = 0.5 + 0.5 * Math.sin(T * (1.5 + v / 90) - i * 0.62);
        loops[i].setAttribute("rx", (4.4 + 7.4 * w).toFixed(2));
      }
      el.style.setProperty("--aws-x", px.toFixed(3));
      el.style.setProperty("--aws-y", py.toFixed(3));
    };
    let raf = 0, prev = 0, seen = true;
    const loop = (now: number) => {
      raf = 0;
      const dt = Math.min(50, now - (prev || now));
      prev = now;
      frame(dt);
      if (seen && !document.hidden && !reduced.matches) raf = requestAnimationFrame(loop);
      else prev = 0;
    };
    const go = () => { if (!raf && seen && !document.hidden && !reduced.matches) raf = requestAnimationFrame(loop); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      over = true; idle = 0;
    };
    const leave = () => { over = false; tx = 0; ty = 0; };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); });
    io.observe(el);
    document.addEventListener("visibilitychange", go);
    reduced.addEventListener?.("change", go);
    go();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", go);
      reduced.removeEventListener?.("change", go);
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave);
    };
  }, []);

  const line = text.map((t) => t.toUpperCase()).join(" · ") + " · ";
  return (
    <button
      ref={root}
      type="button"
      className="aws-root"
      aria-label={`${label}: ${text.join(", ")}`}
      style={{ "--aws-size": `${size}px`, "--aws-tone": tone } as CSSProperties}
      onClick={() => { kick.current(true); tick(1500); onPress?.(); }}
    >
      <style>{css}</style>
      <span className="aws-tilt">
        <svg className="aws-rim" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="98.6" />
        </svg>
        <svg className="aws-text" viewBox="0 0 200 200" aria-hidden="true">
          <defs><path id={`${id}-p`} d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0" /></defs>
          <text><textPath href={`#${id}-p`} textLength="484" lengthAdjust="spacing">{line}</textPath></text>
        </svg>
        <svg className="aws-coil" viewBox="0 0 80 80" aria-hidden="true">
          {RINGS.map((i) => (
            <ellipse key={i} cx={40 + (i - 2) * 3.4} cy="40" rx="8" ry="21" transform={`rotate(${-24 + i * 3} 40 40)`} />
          ))}
        </svg>
      </span>
    </button>
  );
}

const css = `
.aws-root,.aws-root *{box-sizing:border-box}
.aws-root svg{max-width:none}
.aws-root{--aws-x:0;--aws-y:0;position:relative;display:block;width:var(--aws-size,250px);height:var(--aws-size,250px);margin:0;padding:0;border:0;background:none;border-radius:50%;line-height:1;letter-spacing:normal;text-transform:none;appearance:none;-webkit-appearance:none;cursor:pointer;color:var(--aws-tone,#eef3f9);font:inherit;perspective:700px;-webkit-tap-highlight-color:transparent}
.aws-root:focus-visible{outline:2px solid #9cc3ff;outline-offset:6px}
.aws-tilt{position:absolute;inset:0;display:block;transform:rotateX(calc(var(--aws-y)*-16deg)) rotateY(calc(var(--aws-x)*16deg));transition:scale .25s cubic-bezier(.3,1.4,.5,1);will-change:transform}
.aws-root:active .aws-tilt{scale:.96}
.aws-tilt svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.aws-rim circle{fill:none;stroke:currentColor;stroke-opacity:.55;stroke-width:.8}
.aws-text{will-change:transform}
.aws-text text{font-size:10.4px;font-weight:500;letter-spacing:.2em;fill:currentColor}
.aws-tilt .aws-coil{inset:27%;width:46%;height:46%;will-change:transform;transform:translateZ(18px)}
.aws-coil ellipse{fill:none;stroke:currentColor;stroke-width:.9}
`;
