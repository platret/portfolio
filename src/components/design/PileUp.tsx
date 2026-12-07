"use client";
// Construct Design · pile-up. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=pile-up

/**
 * PILE UP
 *
 * The steps of a product, as slabs that pile up while you scroll. Each one
 * comes up from below, lands on the one before and pins there; the ones
 * underneath sink back a step, shrink and fade toward the ground, so the pile
 * has depth and you can still read how many are under it. The landing is a
 * spring: the whole pile gives a little when a new slab hits it. Scroll back
 * and they peel off again.
 *
 * It owns its scroll: the block is a small scroll area (wheel, touch and keys
 * all work) and nothing listens to the page. A scroll that ends between two
 * slabs settles on the nearer one. Left alone it deals itself, back and
 * forth, and stops the moment a pointer, a finger or a key arrives.
 *
 * One file, React only. It fills its parent: give the parent a size.
 *
 *   <div style={{ height: 420 }}>
 *     <PileUp steps={[{ title: "Book a pickup", line: "A rider in 14 minutes.", tag: "14 min", tone: "#17181a", ink: "#fff" }]} />
 *   </div>
 *
 * Props
 *   steps     the slabs: { title, line, tag, tone, ink }[]      four steps of a courier
 *   label     the small name above the pile                     "Hopp"
 *   note      the grey words beside it                          "How it works"
 *   depth     how much a buried slab shrinks, per step, in %    6
 *   bounce    how the pile takes a landing: "off" | "soft" | "springy"   "soft"
 *   autoplay  deal itself while nobody is there                 true
 *   onStep    called with the index of the slab on top
 *   sound     a soft tick when a slab pins (silent under <html data-cd-mute="1">)  true
 *
 * Keyboard: focus it, then ↑/↓ or Space walk slab by slab, Home/End the ends.
 * Reduced motion: no autoplay, no spring; the slabs still follow your scroll.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

/* ------------------------------------------------------------------ sound
   A tiny synthesized click, made in the browser (no audio files, nothing to
   load). Silent when `sound` is false, when the page sets
   <html data-cd-mute="1">, and until the visitor has interacted with the
   page. The AudioContext is created on the first sound, not before.
   To make the block silent for good, delete this hook and its calls. */
type Blip = {
  f: number; //          start frequency, Hz (for noise: the band's centre)
  to?: number; //        glide to this frequency over the sound
  d?: number; //         length in seconds (≤ 0.06)
  g?: number; //         peak gain (capped at 0.06)
  type?: OscillatorType; // "sine" | "triangle" | "square" | "sawtooth"
  noise?: boolean; //    a filtered noise burst instead of a tone (clicks, taps)
  at?: number; //        start this many seconds from now
};
function useBlip(on: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return useCallback(
    (b: Blip) => {
      if (!on || typeof window === "undefined") return;
      if (document.documentElement.dataset.cdMute === "1") return;
      const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      try {
        const AC =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const a = (ctx.current ??= new AC());
        if (a.state === "suspended") void a.resume();
        const t = a.currentTime + (b.at ?? 0);
        const d = Math.min(b.d ?? 0.035, 0.06);
        const amp = a.createGain();
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(Math.min(b.g ?? 0.035, 0.06), t + 0.003);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + d);
        amp.connect(a.destination);
        let src: AudioScheduledSourceNode;
        if (b.noise) {
          const buf = a.createBuffer(1, Math.ceil(a.sampleRate * d), a.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
          const n = a.createBufferSource();
          n.buffer = buf;
          const bp = a.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = b.f;
          bp.Q.value = 1.4;
          n.connect(bp).connect(amp);
          src = n;
        } else {
          const o = a.createOscillator();
          o.type = b.type ?? "sine";
          o.frequency.setValueAtTime(b.f, t);
          if (b.to) o.frequency.exponentialRampToValueAtTime(b.to, t + d);
          o.connect(amp);
          src = o;
        }
        src.start(t);
        src.stop(t + d + 0.01);
      } catch {
        /* sound is a nicety; never let it break the block */
      }
    },
    [on],
  );
}

/* ----------------------------------------------------------- scroll drive
   The block owns a small scroll area, and everything in it is drawn from how
   far that area is scrolled (0 → 1). This hook reads the position once a
   frame and hands it to `frame`. While nobody is there it scrolls the area
   itself, slowly, back and forth, so the block shows what it does; a pointer,
   a wheel, a finger or a key stops that at once, and it starts again 1.8s
   after they leave. With `stops` it also settles on a stop when a scroll
   ends (the next one in the direction you were going, once you are a fifth
   of the way there), and the arrow keys walk from stop to stop.
   No window listeners: it only ever looks at its own two elements. */
type Frame = { p: number; dt: number; user: boolean; reduced: boolean };
type Drive = { auto: boolean; follow?: boolean; stops?: number; leg?: number; hold?: number; frame: (f: Frame) => void };
function useScrollDrive({ auto, follow = false, stops = 0, leg = 5200, hold = 900, frame }: Drive) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const cb = useRef(frame);
  cb.current = frame;
  const go = useRef<(top: number) => void>(() => {});

  useEffect(() => {
    const el = root.current;
    const sc = scroller.current;
    if (!el || !sc) return;
    if (follow) {
      // Follow the page instead of owning a scroll: the block is read as it passes
      // through the window, so the wheel and a finger always move the page.
      sc.style.overflowY = "hidden";
      sc.tabIndex = -1;
      const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
      const track = el.parentElement?.closest<HTMLElement>("[data-follow-track]") ?? null;
      let fr = 0;
      let at = performance.now();
      // Only run while the block (or its track) is near the screen.
      const watch = new IntersectionObserver(([e]) => {
        cancelAnimationFrame(fr);
        fr = 0;
        if (e.isIntersecting) {
          at = performance.now();
          fr = requestAnimationFrame(step);
        }
      }, { rootMargin: "20% 0px" });
      const step = (now: number) => {
        fr = requestAnimationFrame(step);
        const dt = Math.min(0.05, (now - at) / 1000);
        at = now;
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        if (r.bottom < 0 || r.top > vh) return;
        const start = vh * 0.85; //                         its top this low: nothing read yet
        const end = Math.min(start - 1, (vh - r.height) / 2); // centred in the window: all of it
        // Inside a [data-follow-track] the block is pinned (sticky) and is read across the track's length.
        const t = track?.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, t ? (r.top - t.top) / Math.max(1, t.height - r.height) : (start - r.top) / (start - end)));
        sc.scrollTop = p * Math.max(0, sc.scrollHeight - sc.clientHeight);
        cb.current({ p, dt, user: true, reduced: rm.matches });
      };
      watch.observe(track ?? el);
      return () => {
        watch.disconnect();
        cancelAnimationFrame(fr);
        sc.style.overflowY = "";
        sc.tabIndex = 0;
      };
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const n = Math.max(2, stops); // the demo walks these; with no stops, just the two ends
    let visible = typeof IntersectionObserver === "undefined";
    let hover = false;
    let focus = false;
    let touching = false;
    let lastUser = -1e9; //   the last time a person moved it
    let person = false; //    a person has the scroll (until the demo takes it back)
    let glide: number | null = null; // a position we are easing to (a stop, a key press)
    let gy = 0;
    let mine = -10; //        the last position we set ourselves
    let rest = 0; //          the stop it last rested on
    let demo: { from: number; to: number; t: number; dur: number; wait: number; i: number; dir: number } | null = null;
    let raf = 0;
    let last = performance.now();
    const max = () => Math.max(1, sc.scrollHeight - sc.clientHeight);
    const put = (y: number) => {
      sc.scrollTop = y;
      mine = sc.scrollTop;
    };
    const take = () => {
      lastUser = performance.now();
      if (!person && stops > 1) rest = Math.round((sc.scrollTop / max()) * (stops - 1));
      person = true;
      demo = null;
    };
    go.current = (top) => {
      take();
      gy = sc.scrollTop;
      glide = Math.min(max(), Math.max(0, top));
      if (stops > 1) rest = Math.round((glide / max()) * (stops - 1));
    };

    const onWheel = () => {
      take();
      glide = null;
    };
    const onTouchStart = () => {
      touching = true;
      take();
      glide = null;
    };
    const onTouchEnd = () => {
      touching = false;
      lastUser = performance.now();
    };
    const onScroll = () => {
      if (person && Math.abs(sc.scrollTop - mine) > 1.5) lastUser = performance.now();
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hover = true;
      take();
    };
    const onLeave = () => {
      hover = false;
      lastUser = performance.now();
    };
    const onFocusIn = (e: FocusEvent) => {
      let keyboard = true;
      try {
        keyboard = !!(e.target as Element | null)?.matches(":focus-visible");
      } catch {
        keyboard = true;
      }
      if (!keyboard) return;
      focus = true;
      take();
    };
    const onFocusOut = () => {
      focus = false;
      lastUser = performance.now();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== sc && (e.key === " " || e.key === "Enter")) return; // a button inside keeps its keys
      const m = max();
      const y = glide ?? sc.scrollTop;
      const fwd = e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey);
      const back = e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && e.shiftKey);
      let to: number | null = null;
      if (e.key === "Home") to = 0;
      else if (e.key === "End") to = m;
      else if (fwd || back) {
        const d = fwd ? 1 : -1;
        if (stops > 1) to = ((Math.min(stops - 1, Math.max(0, Math.round((y / m) * (stops - 1)) + d))) / (stops - 1)) * m;
        else to = y + d * m * (e.key.length > 1 && !e.key.startsWith("Arrow") ? 0.5 : e.key === " " ? 0.5 : 0.1);
      }
      if (to === null) return;
      e.preventDefault();
      go.current(to);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      const m = max();
      const reduced = mq.matches;
      const idle = !hover && !focus && !touching && now - lastUser > 1800;
      if (auto && !reduced && idle) {
        if (!demo) {
          // take over from wherever it was left
          person = false;
          glide = null;
          const y = sc.scrollTop;
          const dir = y >= m - 2 ? -1 : 1;
          const i = dir === 1 ? Math.min(n - 1, Math.floor((y / m) * (n - 1) + 0.02) + 1) : n - 2;
          const to = (i / (n - 1)) * m;
          demo = { from: y, to, t: 0, wait: 0.4, i, dir, dur: Math.max(0.4, ((leg / 1000) * Math.abs(to - y)) / (m / (n - 1))) };
        }
        const d = demo;
        if (d.wait > 0) d.wait -= dt;
        else {
          d.t = Math.min(1, d.t + dt / d.dur);
          put(d.from + (d.to - d.from) * (0.5 - 0.5 * Math.cos(Math.PI * d.t)));
          if (d.t >= 1) {
            const dir = d.i + d.dir > n - 1 || d.i + d.dir < 0 ? -d.dir : d.dir;
            const i = d.i + dir;
            demo = { from: d.to, to: (i / (n - 1)) * m, t: 0, dur: leg / 1000, wait: hold / 1000, i, dir };
          }
        }
      } else {
        demo = null;
        if (glide !== null) {
          gy += (glide - gy) * (1 - Math.exp(-dt * 13));
          if (Math.abs(glide - gy) < 0.6) {
            gy = glide;
            glide = null;
          }
          put(gy);
        } else if (stops > 1 && person && !touching && now - lastUser > 150) {
          const at = (sc.scrollTop / m) * (stops - 1);
          if (at > rest + 0.2) rest = Math.max(rest + 1, Math.round(at));
          else if (at < rest - 0.2) rest = Math.min(rest - 1, Math.round(at));
          rest = Math.min(stops - 1, Math.max(0, rest));
          const near = (rest / (stops - 1)) * m;
          if (Math.abs(near - sc.scrollTop) > 1) {
            gy = sc.scrollTop;
            glide = near;
          }
        }
      }
      cb.current({ p: Math.min(1, Math.max(0, sc.scrollTop / m)), dt, user: person, reduced });
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.15 });
      io.observe(el);
    }
    sc.addEventListener("wheel", onWheel, { passive: true });
    sc.addEventListener("touchstart", onTouchStart, { passive: true });
    sc.addEventListener("touchend", onTouchEnd, { passive: true });
    sc.addEventListener("touchcancel", onTouchEnd, { passive: true });
    sc.addEventListener("scroll", onScroll, { passive: true });
    sc.addEventListener("keydown", onKey);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      sc.removeEventListener("wheel", onWheel);
      sc.removeEventListener("touchstart", onTouchStart);
      sc.removeEventListener("touchend", onTouchEnd);
      sc.removeEventListener("touchcancel", onTouchEnd);
      sc.removeEventListener("scroll", onScroll);
      sc.removeEventListener("keydown", onKey);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
    };
  }, [auto, follow, stops, leg, hold]);

  return { root, scroller, go };
}

/** A spring, stepped in small slices so a slow frame can't blow it up. */
type Spring = { x: number; v: number };
function spring(s: Spring, to: number, dt: number, k: number, c: number) {
  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.v += (-k * (s.x - to) - c * s.v) * h;
    s.x += s.v * h;
  }
}
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

type Step = { title: string; line: string; tag: string; tone: string; ink: string };
type Props = {
  steps?: Step[];
  label?: string;
  note?: string;
  depth?: number;
  bounce?: "off" | "soft" | "springy";
  autoplay?: boolean;
  /** follow the page scroll instead of owning one, so the page never stops under it */
  follow?: boolean;
  onStep?: (index: number) => void;
  sound?: boolean;
};

const STEPS: Step[] = [
  { title: "Book a pickup", line: "Tell us where. A rider is at your door in about 14 minutes.", tag: "14 min", tone: "#17181a", ink: "#ffffff" },
  { title: "Hand it over", line: "No box, no label. We wrap it and tag it on your doorstep.", tag: "No box", tone: "#d6fb41", ink: "#17181a" },
  { title: "Watch it move", line: "Follow the bike street by street, with an arrival time that holds.", tag: "Live", tone: "#1f6bff", ink: "#ffffff" },
  { title: "Signed for", line: "A photo and a signature reach your inbox the second it lands.", tag: "Proof", tone: "#ffffff", ink: "#17181a" },
];

const DAMP = { off: 30, soft: 19, springy: 12.5 }; // for a stiffness of 220: critical is about 30

export default function PileUp({
  steps = STEPS,
  label = "Hopp",
  note = "How it works",
  depth = 6,
  bounce = "soft",
  autoplay = true,
  follow = false,
  onStep,
  sound = true,
}: Props) {
  const blip = useBlip(sound);
  const n = steps.length;
  const cards = useRef<(HTMLElement | null)[]>([]);
  const st = useRef({ x: 0, v: 0, shown: -1, top: 0 });
  const [top, setTop] = useState(0);
  st.current.shown = -1; // a prop may have changed: paint the next frame again

  const { root, scroller } = useScrollDrive({
    auto: autoplay,
    follow,
    stops: n,
    leg: 1500,
    hold: 1100,
    frame: ({ p, dt, user, reduced }) => {
      const s = st.current;
      const to = p * (n - 1); // which slab is on top, as a fraction
      if (reduced) {
        s.x = to;
        s.v = 0;
      } else spring(s, to, dt, 220, DAMP[bounce] ?? DAMP.soft);
      if (Math.abs(s.x - s.shown) < 0.0002) return;
      s.shown = s.x;
      for (let i = 0; i < n; i++) {
        const el = cards.current[i];
        if (!el) continue;
        const t = s.x - (i - 1); //            0 = waiting below, 1 = landed (it may overshoot)
        const land = i === 0 ? 1 : Math.max(0, t);
        const under = Math.max(0, s.x - i); // how many slabs are on top of this one
        el.style.setProperty("--y", (Math.max(0, 1 - land) * 62 - Math.min(0.2, Math.max(0, land - 1)) * 5 - under * 3.7).toFixed(3));
        el.style.setProperty("--s", (1 - (depth / 100) * under).toFixed(4));
        el.style.setProperty("--r", (Math.max(0, 1 - land) * 2.5).toFixed(3));
        el.style.setProperty("--dim", Math.min(0.62, under * 0.2).toFixed(3));
        el.style.setProperty("--o", clamp((s.x - (i - 2)) * 3).toFixed(3));
      }
      const now = clamp(Math.round(s.x), 0, n - 1);
      if (now !== s.top) {
        if (user) blip(now > s.top ? { f: 1900, noise: true, d: 0.026, g: 0.045 } : { f: 1200, noise: true, d: 0.022, g: 0.03 });
        s.top = now;
        setTop(now);
        if (user) onStep?.(now);
      }
    },
  });

  return (
    <>
      <style>{css}</style>
      <div ref={root} className="plu">
        <div ref={scroller} className="plu-scroll" tabIndex={0} role="group" aria-label={`${label}: ${note}. ${n} steps, scroll to go through them.`}>
          <div className="plu-pin">
            <div className="plu-head">
              <span className="plu-name">
                <b>{label}</b>
                <span>{note}</span>
              </span>
              <span className="plu-count" aria-hidden>
                <span key={top} className="plu-count-n">
                  {String(top + 1).padStart(2, "0")}
                </span>
                <i>/ {String(n).padStart(2, "0")}</i>
              </span>
            </div>
            <ol className="plu-pile">
              {steps.map((s, i) => (
                <li
                  key={i}
                  ref={(el) => {
                    cards.current[i] = el;
                  }}
                  className="plu-card"
                  aria-current={i === top ? "step" : undefined}
                  style={
                    {
                      "--tone": s.tone,
                      "--ink": s.ink,
                      "--y": i === 0 ? 0 : 62,
                      "--o": i < 2 ? 1 : 0,
                      "--r": i === 0 ? 0 : 2.5,
                      zIndex: i + 1,
                    } as CSSProperties
                  }
                >
                  <span className="plu-top">
                    <span className="plu-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="plu-tag">{s.tag}</span>
                  </span>
                  <span className="plu-body">
                    <span className="plu-title">{s.title}</span>
                    <span className="plu-line">{s.line}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="plu-run" style={{ height: `${(n - 1) * 70}%` }} aria-hidden />
        </div>
      </div>
    </>
  );
}

const css = `
.plu {
  position: relative;
  box-sizing: border-box;
  width: 100%; height: 100%;
  min-width: 280px; min-height: 300px;
  container-type: size;
  color: #17181a;
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
}
.plu *, .plu *::before, .plu *::after { box-sizing: border-box; }

/* the scroll area: the pile is pinned, the empty run below it is the travel */
.plu-scroll {
  position: absolute; inset: 0;
  overflow-x: hidden; overflow-y: auto;
  scrollbar-width: none;
  outline: none;
}
.plu-scroll::-webkit-scrollbar { display: none; }
.plu-scroll:focus-visible { box-shadow: inset 0 0 0 2px #17181a; border-radius: 14px; }
.plu-pin {
  position: sticky; top: 0;
  height: 100%;
  overflow: hidden;
  /* the next slab waits half out of sight: it fades off instead of being cut */
  -webkit-mask: linear-gradient(#000 0 86%, transparent 99.5%);
  mask: linear-gradient(#000 0 86%, transparent 99.5%);
}

.plu-head {
  position: absolute; left: 0; right: 0; top: clamp(16px, 5.2cqh, 30px);
  display: flex; align-items: baseline; justify-content: space-between;
  width: min(80cqw, 470px);
  margin: 0 auto;
  font-size: 12.5px; line-height: 1;
}
.plu-name { display: flex; gap: 7px; color: #737270; }
.plu-name b { font-weight: 500; color: #17181a; }
.plu-count {
  display: inline-flex; gap: 4px;
  font: 500 11.5px/1 ui-monospace, "SF Mono", Menlo, monospace;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
}
.plu-count i { font-style: normal; color: #9a9996; }
.plu-count-n { display: inline-block; animation: plu-roll 380ms cubic-bezier(.3, 1.5, .5, 1); }
@keyframes plu-roll { from { transform: translateY(90%); opacity: 0; } }

.plu-pile { position: absolute; inset: 0; margin: 0; padding: 0; list-style: none; }
/* one slab. --y: how far below its place it is (in % of the block's height),
   --s: its size once buried, --r: the tilt it arrives with, --dim: how far it has faded back */
.plu-card {
  --y: 0; --s: 1; --r: 0; --dim: 0; --o: 1;
  position: absolute;
  left: 50%; top: 25cqh;
  width: min(80cqw, 470px); height: 56cqh;
  margin-left: calc(min(80cqw, 470px) / -2);
  display: flex; flex-direction: column; justify-content: space-between;
  padding: clamp(14px, 4.6cqh, 26px) clamp(16px, 4.4cqw, 26px);
  border-radius: clamp(18px, 5.4cqh, 28px);
  background: var(--tone);
  color: var(--ink);
  opacity: var(--o);
  transform-origin: 50% 0;
  transform: translateY(calc(var(--y) * 1cqh)) rotate(calc(var(--r) * 1deg)) scale(var(--s));
  box-shadow: 0 -1px 0 rgb(255 255 255 / .14) inset, 0 0 0 1px rgb(0 0 0 / .05), 0 -10px 24px -14px rgb(0 0 0 / .28);
  will-change: transform;
}
/* buried slabs fade toward the ground they sit on */
.plu-card::after {
  content: ""; position: absolute; inset: -1px; border-radius: inherit;
  background: #f1f1f0; opacity: var(--dim);
  pointer-events: none;
}
.plu-top { display: flex; align-items: center; justify-content: space-between; }
.plu-num {
  font: 500 12px/1 ui-monospace, "SF Mono", Menlo, monospace;
  font-variant-numeric: tabular-nums;
  opacity: .62;
}
.plu-tag {
  padding: 5px 9px 5px; border-radius: 99px;
  font-size: 11.5px; line-height: 1; font-weight: 500;
  background: color-mix(in srgb, var(--ink) 13%, transparent);
}
.plu-body { display: flex; flex-direction: column; gap: clamp(5px, 1.8cqh, 10px); }
.plu-title {
  font-size: clamp(22px, min(7.6cqw, 9.4cqh), 44px);
  line-height: 1; font-weight: 500; letter-spacing: -0.03em;
}
.plu-line {
  max-width: 30em;
  font-size: clamp(12.5px, 3.1cqw, 15.5px);
  line-height: 1.36;
  opacity: .68;
  text-wrap: pretty;
}
`;
