"use client";
// Construct Design · split-gate. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=split-gate

/**
 * SPLIT GATE
 *
 * A headline that opens. One huge word fills the block; scroll and it is cut
 * clean through the middle of its letters, the top half lifting and the
 * bottom half dropping, and what was behind it comes through the gap: here a
 * club's line-up for the night, with a button for tickets. The panel does not
 * slide in: it is already there, and the two halves of the word uncover it.
 * The opening is a spring, so the halves knock once against their stops.
 * Scroll back and the word closes over it.
 *
 * It owns its scroll: the block is a small scroll area (wheel, touch and keys
 * all work) and nothing listens to the page. A scroll that ends halfway
 * settles open or shut. Left alone it opens and closes by itself, and stops
 * the moment a pointer, a finger or a key arrives.
 *
 * One file, React only. It fills its parent: give the parent a size.
 *
 *   <div style={{ height: 420 }}>
 *     <SplitGate word="FRIDAY" cta="Get tickets · €24" onAction={() => buy()} />
 *   </div>
 *
 * Props
 *   word      the headline (short: it is fitted to the width)   "FRIDAY"
 *   label     the small line above the word                     "Halle 9"
 *   kicker    the quieter words beside the label                 "Club night"
 *   behind    what the panel holds, for screen readers          "the line-up"
 *   date      the panel's first line                            "21 November"
 *   acts      the rows: { time, name, kind }[]                  three acts
 *   cta       the button                                         "Get tickets · €24"
 *   tone      the panel's colour                                 "#17181a"
 *   open      how far it opens, in % of the block's height      56
 *   autoplay  open and close while nobody is there              true
 *   onAction  called when the button is pressed
 *   sound     a soft knock when it lands open or shut, a click on the button (silent under <html data-cd-mute="1">)  true
 *
 * Keyboard: focus it, then ↓ or Space opens, ↑ closes; Tab reaches the button once it is open.
 * Reduced motion: no autoplay, no spring; the word still follows your scroll.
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

type Act = { time: string; name: string; kind: string };
type Props = {
  word?: string;
  label?: string;
  kicker?: string;
  behind?: string;
  date?: string;
  acts?: Act[];
  cta?: string;
  tone?: string;
  open?: number;
  autoplay?: boolean;
  /** follow the page scroll instead of owning one, so the page never stops under it */
  follow?: boolean;
  onAction?: () => void;
  sound?: boolean;
};

const ACTS: Act[] = [
  { time: "21:00", name: "Doors", kind: "Bar open" },
  { time: "22:30", name: "Okta Field", kind: "Live" },
  { time: "00:15", name: "Maren Lund", kind: "DJ set" },
];

export default function SplitGate({
  word = "FRIDAY",
  label = "Halle 9",
  kicker = "Club night",
  behind = "the line-up",
  date = "21 November",
  acts = ACTS,
  cta = "Get tickets · €24",
  tone = "#17181a",
  open = 56,
  autoplay = true,
  follow = false,
  onAction,
  sound = true,
}: Props) {
  const blip = useBlip(sound);
  const st = useRef({ x: 0, v: 0, shown: -1, state: 0 });
  const [isOpen, setIsOpen] = useState(false);

  const { root, scroller } = useScrollDrive({
    auto: autoplay,
    follow,
    stops: 2,
    leg: 1700,
    hold: 1700,
    frame: ({ p, dt, user, reduced }) => {
      const s = st.current;
      if (reduced) {
        s.x = p;
        s.v = 0;
      } else spring(s, p, dt, 170, 15);
      if (Math.abs(s.x - s.shown) < 0.0002) return;
      s.shown = s.x;
      root.current?.style.setProperty("--t", s.x.toFixed(4));
      // it lands: once when it comes to rest open, once when it shuts
      const state = s.x > 0.97 ? 1 : s.x < 0.03 ? 0 : s.state === 1 && s.x > 0.5 ? 1 : s.state === 0 && s.x < 0.5 ? 0 : 0.5;
      if (state !== s.state) {
        if (user && state === 1) blip({ f: 420, to: 260, d: 0.05, g: 0.05, type: "triangle" });
        if (user && state === 0) blip({ f: 1500, noise: true, d: 0.026, g: 0.04 });
        if (state !== 0.5) setIsOpen(state === 1);
        s.state = state;
      }
    },
  });

  const letters = Math.max(3, word.length);

  return (
    <>
      <style>{css}</style>
      <div ref={root} className="spg" data-open={isOpen} style={{ "--spg-tone": tone, "--open": open, "--n": letters } as CSSProperties}>
        <div ref={scroller} className="spg-scroll" tabIndex={0} role="group" aria-label={`${label}, ${word}. Scroll to open ${behind}.`}>
          <div className="spg-pin">
            <span className="spg-label">
              <b>{label}</b>
              <span>{kicker}</span>
            </span>

            <div className="spg-panel" aria-hidden={!isOpen}>
              <div className="spg-in">
                <span className="spg-date">
                  <span>{date}</span>
                  <span>{acts.length} on the bill</span>
                </span>
                <ul className="spg-acts">
                  {acts.map((a, i) => (
                    <li key={i} style={{ "--i": i } as CSSProperties}>
                      <span className="spg-time">{a.time}</span>
                      <span className="spg-act">{a.name}</span>
                      <span className="spg-kind">{a.kind}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="spg-cta"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={(e) => {
                    e.stopPropagation();
                    blip({ f: 2400, noise: true, d: 0.02, g: 0.05 });
                    onAction?.();
                  }}
                >
                  {cta}
                  <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden>
                    <path d="M1 5h11M8.5 1.5 12 5 8.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>

            {/* the word, twice: one copy keeps its top half, the other its bottom half */}
            <span className="spg-word spg-up" aria-hidden>
              {word}
            </span>
            <span className="spg-word spg-down" aria-hidden>
              {word}
            </span>

            <span className="spg-hint" aria-hidden>
              Scroll to open
              <svg width="10" height="12" viewBox="0 0 10 12">
                <path d="M5 1v9M1.5 6.8 5 10.3l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <div className="spg-run" aria-hidden />
        </div>
      </div>
    </>
  );
}

const css = `
.spg {
  --spg-tone: #17181a;
  --t: 0;            /* 0 shut → 1 open (the spring may pass 1) */
  --open: 56;        /* how far it opens, in cqh */
  --n: 6;            /* letters in the word */
  --cut: 51%;        /* where the letters are cut */
  --g: calc(var(--t) * var(--open) * 1cqh);
  position: relative;
  box-sizing: border-box;
  width: 100%; height: 100%;
  min-width: 280px; min-height: 300px;
  container-type: size;
  color: #17181a;
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
}
.spg *, .spg *::before, .spg *::after { box-sizing: border-box; }
.spg svg { display: block; flex: none; }

/* the scroll area: the picture is pinned, the empty run below it is the travel */
.spg-scroll {
  position: absolute; inset: 0;
  overflow-x: hidden; overflow-y: auto;
  scrollbar-width: none;
  outline: none;
}
.spg-scroll::-webkit-scrollbar { display: none; }
.spg-scroll:focus-visible { box-shadow: inset 0 0 0 2px #17181a; border-radius: 14px; }
.spg-pin { position: sticky; top: 0; height: 100%; overflow: hidden; }
.spg-run { height: 130%; }

.spg-label, .spg-hint {
  position: absolute; left: 0; right: 0;
  display: flex; align-items: center; justify-content: center; gap: 7px;
  font-size: 12.5px; line-height: 1; color: #737270;
}
.spg-label { top: clamp(16px, 5.2cqh, 32px); opacity: calc(1 - var(--t) * 2.4); }
.spg-label b { font-weight: 500; color: #17181a; }
.spg-hint { bottom: clamp(16px, 5.2cqh, 32px); gap: 5px; font-size: 11.5px; opacity: calc(1 - var(--t) * 5); }
.spg-hint svg { animation: spg-nudge 1.6s cubic-bezier(.5, 0, .3, 1) infinite; }
@keyframes spg-nudge { 0%, 100% { transform: translateY(-1.5px); } 50% { transform: translateY(1.5px); } }

/* the word: sized so its letters span the block, cut at --cut */
.spg-word {
  position: absolute; left: 0; right: 0; top: 50%;
  height: 1em; margin-top: -.5em;
  font-size: min(calc(124cqw / var(--n)), 34cqh);
  line-height: 1; font-weight: 600; letter-spacing: -0.045em;
  text-align: center; white-space: nowrap;
  pointer-events: none;
  will-change: transform;
}
.spg-up   { clip-path: inset(-20% -10% calc(100% - var(--cut)) -10%); transform: translateY(calc(var(--g) * -.5)); }
.spg-down { clip-path: inset(var(--cut) -10% -20% -10%);              transform: translateY(calc(var(--g) * .5)); }

/* the panel is its full size from the start; the gap between the two halves
   is a window onto it, so it is uncovered, not stretched */
.spg-panel {
  position: absolute; left: 50%; top: calc(50% + .01em);
  width: min(86cqw, 540px); height: calc(var(--open) * 1cqh);
  transform: translate(-50%, -50%);
  border-radius: clamp(14px, 4.6cqh, 24px);
  background: var(--spg-tone);
  color: #fff;
  clip-path: inset(calc((1 - min(var(--t), 1)) * var(--open) * .5cqh) calc((1 - min(var(--t) * 2.5, 1)) * 11%) round clamp(14px, 4.6cqh, 24px));
  font-size: 0;
}
.spg[data-open="false"] .spg-panel { pointer-events: none; }
.spg-in {
  height: 100%;
  display: flex; flex-direction: column; justify-content: space-between;
  padding: clamp(12px, 4.2cqh, 24px) clamp(14px, 4.4cqw, 26px);
  transform: scale(calc(.94 + .06 * min(var(--t), 1.04)));
}
.spg-date {
  display: flex; justify-content: space-between;
  font-size: clamp(11px, 3.2cqh, 13.5px); line-height: 1;
  color: rgb(255 255 255 / .6);
}
.spg-acts { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
.spg-acts li {
  display: flex; align-items: baseline; gap: clamp(10px, 3cqw, 18px);
  padding: clamp(4px, 1.5cqh, 9px) 0;
  border-top: 1px solid rgb(255 255 255 / .1);
  /* each row arrives a little after the one above it */
  opacity: clamp(0, calc((var(--t) - .3 - var(--i) * .12) * 4), 1);
  transform: translateY(calc(clamp(0, calc(1 - (var(--t) - .3 - var(--i) * .12) * 2.6), 1) * 10px));
}
.spg-acts li:first-child { border-top: 0; }
.spg-time { font: 500 clamp(10.5px, 3.1cqh, 13px)/1 ui-monospace, "SF Mono", Menlo, monospace; font-variant-numeric: tabular-nums; color: rgb(255 255 255 / .55); }
.spg-act { flex: 1; font-size: clamp(15px, 5.1cqh, 29px); line-height: 1.05; font-weight: 500; letter-spacing: -0.025em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spg-kind { font-size: clamp(10.5px, 3.1cqh, 13px); line-height: 1; color: rgb(255 255 255 / .55); white-space: nowrap; }

.spg-cta {
  display: flex; align-items: center; justify-content: space-between;
  width: 100%; height: clamp(32px, 9.6cqh, 46px);
  padding: 0 clamp(13px, 3.6cqw, 18px);
  border: 0; border-radius: 99px;
  background: #fff; color: #17181a;
  font: inherit; font-size: clamp(12.5px, 3.7cqh, 15px); font-weight: 500; line-height: 1;
  cursor: pointer;
  /* the last thing to arrive, so a half-open gate never shows a slice of it */
  opacity: clamp(0, calc((var(--t) - .72) * 5), 1);
  transition: transform 240ms cubic-bezier(.3, 1.5, .5, 1);
}
.spg-cta svg { transition: transform 260ms cubic-bezier(.3, 1.5, .5, 1); }
.spg-cta:hover svg { transform: translateX(3px); }
.spg-cta:active { transform: scale(.97); }
.spg-cta:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .spg-hint svg { animation: none; }
  .spg-cta, .spg-cta svg { transition: none; }
}
`;
