"use client";
// Construct Design · tabs-glide. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=tabs-glide

/**
 * TABS GLIDE
 *
 * Tabs with no bar and no card: four words on the page and one drop of ink.
 * Choose a tab and the drop's front edge leaves first, its back edge
 * follows a beat later, so on the way it stretches long and thin, then it
 * lands, catches up with itself and wobbles still. The words it passes
 * over turn white exactly where the drop covers them. Point at another tab
 * and the drop leans a little toward it before you press. Underneath, one
 * big figure per tab slides in from the side you're heading to. Left
 * alone, the drop wanders from tab to tab.
 *
 * One file, React only. Paste it anywhere in a React 18+ project.
 *
 *   <TabsGlide tabs={[{ label: "Overview", content: <Overview /> }, …]} />
 *
 * Props
 *   tabs          { label, content }[]                 four account figures
 *   defaultIndex  the tab it opens on                  0
 *   tone          the drop                             "#17181a"
 *   autoplay      wander while nobody touches it       true
 *   sound         a small drip when a tab is chosen    true
 *   onChange      called with the new index
 *
 * Keyboard: a real tablist. Tab focuses the current tab, ←/→ move and open,
 * Home/End jump to the first/last. Reduced motion: the indicator moves in
 * one piece without stretching, the panels swap without sliding and
 * nothing plays on its own.
 */

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";

type Tab = { label: string; content: ReactNode };
type Props = {
  tabs?: Tab[];
  defaultIndex?: number;
  tone?: string;
  autoplay?: boolean;
  sound?: boolean;
  onChange?: (index: number) => void;
  /** what the tablist is read out as */
  label?: string;
};

/* ── Sound ─────────────────────────────────────────────────────────────
   A tiny synthesized voice, no files. Silent until someone has interacted
   with the page, and while <html data-cd-mute="1"> is set. */
type Voice = { f: number; to?: number; ms?: number; gain?: number; wave?: OscillatorType; at?: number };
let audio: AudioContext | null = null;
function voice(v: Voice) {
  if (typeof window === "undefined" || document.documentElement.dataset.cdMute === "1") return;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  try {
    if (!audio) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      audio = new AC();
    }
    const ac = audio;
    if (ac.state === "suspended") void ac.resume();
    const t = ac.currentTime + 0.004 + (v.at ?? 0) / 1000;
    const d = Math.min(60, v.ms ?? 30) / 1000;
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.min(0.06, v.gain ?? 0.03), t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + d);
    env.connect(ac.destination);
    const o = ac.createOscillator();
    o.type = v.wave ?? "sine";
    o.frequency.setValueAtTime(v.f, t);
    if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, t + d);
    o.connect(env);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch {
    /* sound is a nicety; never let it break the control */
  }
}

/* ── The demo panels: one big figure each ─────────────────────────── */
const Big = ({ v, unit, note }: { v: string; unit?: string; note: string }) => (
  <div className="tg-big">
    <span className="tg-fig">
      {v}
      {unit && <small>{unit}</small>}
    </span>
    <span className="tg-note">{note}</span>
  </div>
);
const DEFAULT_TABS: Tab[] = [
  { label: "Overview", content: <Big v="12" unit=" projects" note="3 shipped this month" /> },
  { label: "Usage", content: <Big v="74" unit="%" note="184,220 of 250,000 requests" /> },
  { label: "Billing", content: <Big v="€96" unit=".00" note="Next invoice on 14 December" /> },
  { label: "Team", content: <Big v="5" unit=" of 8 seats" note="Mara, Theo, Ines and 2 more" /> },
];

type Edge = { x: number; v: number };

export default function TabsGlide({ tabs = DEFAULT_TABS, defaultIndex = 0, tone = "#17181a", autoplay = true, sound = true, onChange, label = "Account" }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState(() => Math.min(Math.max(0, defaultIndex), tabs.length - 1));
  const [leaving, setLeaving] = useState<{ i: number; dir: number } | null>(null);
  const [dir, setDir] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const quiet = useRef(false); // true while it plays itself: no sound, no onChange
  const lean = useRef(0); // -1 / 0 / 1: the drop leans toward the tab you point at
  const track = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const edges = useRef<{ l: Edge; r: Edge; raf: number; ready: boolean; goingRight: boolean }>({
    l: { x: 0, v: 0 },
    r: { x: 0, v: 0 },
    raf: 0,
    ready: false,
    goingRight: true,
  });
  const reduced = useRef(false);
  const activeRef = useRef(active);
  const leaveTimer = useRef(0);

  const target = (i: number) => {
    const b = btns.current[i];
    return b ? { l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth } : { l: 0, r: 0 };
  };

  // Draw the drop from its two edges. The longer it is than where it's
  // heading, the thinner it gets (it keeps its volume, more or less).
  const paint = (aimW: number) => {
    const e = edges.current;
    const el = drop.current;
    const ov = over.current;
    const tr = track.current;
    if (!el || !ov || !tr) return;
    const w = Math.max(8, e.r.x - e.l.x);
    const stretch = aimW > 0 ? Math.max(0, w / aimW - 1) : 0;
    const squash = Math.min(0.32, stretch * 0.38);
    el.style.transform = `translateX(${e.l.x}px) scaleY(${(1 - squash).toFixed(3)})`;
    el.style.width = `${w}px`;
    const inset = (el.offsetHeight * squash) / 2;
    ov.style.clipPath = `inset(${inset.toFixed(1)}px ${(tr.clientWidth - e.r.x).toFixed(1)}px ${inset.toFixed(1)}px ${e.l.x.toFixed(1)}px round 999px)`;
  };

  const go = (i: number) => {
    const e = edges.current;
    const t = target(i);
    if (lean.current < 0) t.l -= 9;
    if (lean.current > 0) t.r += 9;
    const aimW = t.r - t.l;
    cancelAnimationFrame(e.raf);
    if (!e.ready || reduced.current) {
      e.l = { x: t.l, v: 0 };
      e.r = { x: t.r, v: 0 };
      e.ready = true;
      paint(aimW);
      return;
    }
    e.goingRight = t.l > e.l.x;
    let last = performance.now();
    const frame = (now: number) => {
      const steps = Math.max(1, Math.min(4, Math.round((now - last) / 16.67)));
      last = now;
      for (let s = 0; s < steps; s++) {
        // The leading edge is stiff, the trailing one lazy: that's the stretch.
        const lead = e.goingRight ? e.r : e.l;
        const trail = e.goingRight ? e.l : e.r;
        const leadAim = e.goingRight ? t.r : t.l;
        const trailAim = e.goingRight ? t.l : t.r;
        lead.v = (lead.v + (leadAim - lead.x) * 0.2) * 0.66;
        lead.x += lead.v;
        trail.v = (trail.v + (trailAim - trail.x) * 0.075) * 0.74;
        trail.x += trail.v;
      }
      paint(aimW);
      const still =
        Math.abs(e.l.x - t.l) < 0.15 && Math.abs(e.r.x - t.r) < 0.15 && Math.abs(e.l.v) < 0.05 && Math.abs(e.r.v) < 0.05;
      if (still) {
        e.l = { x: t.l, v: 0 };
        e.r = { x: t.r, v: 0 };
        paint(aimW);
        return;
      }
      e.raf = requestAnimationFrame(frame);
    };
    e.raf = requestAnimationFrame(frame);
  };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = mq.matches;
    const on = () => (reduced.current = mq.matches);
    mq.addEventListener("change", on);
    const e = edges.current;
    return () => {
      mq.removeEventListener("change", on);
      cancelAnimationFrame(e.raf);
      clearTimeout(leaveTimer.current);
    };
  }, []);

  // Place the drop on first paint, and again whenever the tabs resize.
  useEffect(() => {
    const tr = track.current;
    if (!tr) return;
    const snap = () => {
      edges.current.ready = false;
      go(activeRef.current);
    };
    snap();
    const ro = new ResizeObserver(snap);
    ro.observe(tr);
    return () => ro.disconnect();
  }, []);

  const choose = (i: number, focus = false) => {
    if (i === active || i < 0 || i >= tabs.length) return;
    const d = i > active ? 1 : -1;
    clearTimeout(leaveTimer.current);
    setLeaving({ i: active, dir: d });
    leaveTimer.current = window.setTimeout(() => setLeaving(null), 240);
    setDir(d);
    setActive(i);
    activeRef.current = i;
    lean.current = 0;
    go(i);
    if (focus) btns.current[i]?.focus();
    if (!quiet.current) onChange?.(i);
    if (sound && !quiet.current) {
      // A drip: a quick upward chirp, pitched a little by where it lands.
      const f = 620 + i * 70;
      voice({ f, to: f * 2.1, ms: 38, gain: 0.034 });
      voice({ f: f * 1.5, to: f * 1.2, ms: 24, gain: 0.012, at: 150 });
    }
  };

  const nudge = (to: number) => {
    if (reduced.current || lean.current === to) return;
    lean.current = to;
    go(activeRef.current);
  };

  /* ── Self-play ───────────────────────────────────────────────────────
     While nobody touches it, the drop wanders from tab to tab. It stops
     the moment a pointer or focus arrives and starts again after you leave.
     Demo behaviour: set autoplay={false} to drop it. */
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    const el = root.current;
    if (!el || !autoplay || tabs.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hops = [1, 1, 1, -2, 2, -3, 1, -1];
    let timer = 0, k = 0, hands = false, seen = false;
    const beat = () => {
      window.clearTimeout(timer);
      if (hands || !seen) return;
      timer = window.setTimeout(() => {
        const nTabs = btns.current.filter(Boolean).length || 1;
        const next = (((activeRef.current + hops[k++ % hops.length]) % nTabs) + nTabs) % nTabs;
        quiet.current = true;
        chooseRef.current(next === activeRef.current ? (next + 1) % nTabs : next);
        beat();
      }, 1700);
    };
    const enter = () => {
      hands = true;
      quiet.current = false;
      window.clearTimeout(timer);
    };
    const leave = () => {
      if (el.matches(":hover") || el.querySelector(":focus-visible")) return; // still here
      hands = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(beat, 2400);
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) beat();
      else window.clearTimeout(timer);
    }, { threshold: 0.4 });
    io.observe(el);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerdown", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", enter);
    el.addEventListener("focusout", leave);
    return () => {
      window.clearTimeout(timer);
      io.disconnect();
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerdown", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", enter);
      el.removeEventListener("focusout", leave);
    };
  }, [autoplay, tabs.length]);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    let to: number | null = null;
    if (e.key === "ArrowRight") to = (active + 1) % tabs.length;
    else if (e.key === "ArrowLeft") to = (active - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = tabs.length - 1;
    if (to === null) return;
    e.preventDefault();
    choose(to, true);
  };

  const labels = (white: boolean) =>
    tabs.map((t, i) => (
      <button
        key={t.label}
        ref={
          white
            ? undefined
            : (el) => {
                btns.current[i] = el;
              }
        }
        type="button"
        role={white ? undefined : "tab"}
        id={white ? undefined : `${uid}-tab-${i}`}
        aria-selected={white ? undefined : i === active}
        aria-controls={white ? undefined : `${uid}-panel`}
        tabIndex={white ? -1 : i === active ? 0 : -1}
        aria-hidden={white || undefined}
        className="tg-tab"
        onClick={white ? undefined : () => choose(i)}
        onPointerEnter={white ? undefined : (e) => e.pointerType === "mouse" && nudge(Math.sign(i - active))}
        onPointerLeave={white ? undefined : () => nudge(0)}
      >
        {t.label}
      </button>
    ));

  return (
    <>
      <style>{css}</style>
      <div className="tg" ref={root} style={{ "--tg-tone": tone } as CSSProperties}>
        <div className="tg-track" ref={track} role="tablist" aria-label={label} onKeyDown={onKey}>
          <span className="tg-drop" ref={drop} aria-hidden />
          {labels(false)}
          <div className="tg-over" ref={over} aria-hidden>
            {labels(true)}
          </div>
        </div>

        <div className="tg-panes">
          {leaving && (
            <div key={`out-${leaving.i}`} className="tg-pane tg-out" data-dir={leaving.dir} aria-hidden>
              {tabs[leaving.i]?.content}
            </div>
          )}
          <div
            key={`in-${active}`}
            className="tg-pane tg-in"
            data-dir={dir}
            role="tabpanel"
            id={`${uid}-panel`}
            aria-labelledby={`${uid}-tab-${active}`}
            tabIndex={0}
          >
            {tabs[active]?.content}
          </div>
        </div>
      </div>
    </>
  );
}

const css = `
.tg {
  --tg-ink: #17181a;
  --tg-mute: #807f7c;
  width: min(384px, 100%);
  font-family: inherit;
  color: var(--tg-ink);
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}
.tg-track {
  position: relative;
  display: flex;
  justify-content: space-between;
}
.tg-tab {
  position: relative;
  flex: 0 0 auto;
  height: 46px;
  padding: 0 17px;
  border: 0;
  border-radius: 999px;
  background: none;
  font: inherit;
  font-size: 17px;
  font-weight: 500;
  letter-spacing: -0.015em;
  color: #6f6e6b;
  cursor: pointer;
  outline: none;
  transition: color 160ms ease;
}
.tg-tab:hover { color: var(--tg-ink); }
.tg-tab:active { transform: scale(.97); }
.tg-tab:focus-visible { box-shadow: 0 0 0 2px #efefef, 0 0 0 4px color-mix(in srgb, var(--tg-tone) 55%, transparent); }
.tg-drop {
  position: absolute;
  top: 0;
  left: 0;
  height: 46px;
  width: 0;
  border-radius: 999px;
  background: var(--tg-tone);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 1px 2px rgba(0,0,0,.2), 0 8px 16px -8px color-mix(in srgb, var(--tg-tone) 70%, transparent);
  transform-origin: 50% 50%;
  will-change: transform, width;
}
.tg-over {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: space-between;
  pointer-events: none;
  clip-path: inset(50% 50% 50% 50%);
}
.tg-over .tg-tab { color: #fff; }

.tg-panes {
  position: relative;
  display: grid;
  height: 138px;
  margin-top: 20px;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
}
.tg-pane {
  grid-area: 1 / 1;
  min-width: 0;
  outline: none;
}
.tg-pane:focus-visible { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--tg-tone) 30%, transparent); border-radius: 14px; }
.tg-in { animation: tg-in 560ms cubic-bezier(.3,1.4,.5,1) both; }
.tg-in[data-dir="0"] { animation: none; }
.tg-out { animation: tg-out 190ms cubic-bezier(.4,0,1,1) both; pointer-events: none; }
@keyframes tg-in {
  from { opacity: 0; transform: translateX(calc(var(--d) * 64px)) scale(.94); }
  45% { opacity: 1; }
  to { opacity: 1; transform: none; }
}
@keyframes tg-out {
  to { opacity: 0; transform: translateX(calc(var(--d) * -52px)) scale(.96); }
}
.tg-pane[data-dir="1"] { --d: 1; }
.tg-pane[data-dir="-1"] { --d: -1; }

.tg-big { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; }
.tg-fig { font-size: 72px; line-height: .95; font-weight: 500; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tg-fig small { font-size: 21px; font-weight: 400; letter-spacing: -0.02em; color: var(--tg-mute); }
.tg-note { font-size: 14px; color: var(--tg-mute); font-variant-numeric: tabular-nums; }

@media (prefers-reduced-motion: reduce) {
  .tg-in, .tg-out { animation-duration: 1ms; }
  .tg-tab:active { transform: none; }
}
`;
