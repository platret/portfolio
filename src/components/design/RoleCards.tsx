"use client";
// Construct Design · role-cards. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=role-cards

/**
 * ROLE CARDS
 *
 * A short career as three dark cards, one open at a time. The open card is
 * tall: years in mono, the role, where it was, its tags as outlined pills
 * and a small burst turning in the corner; the closed ones keep only the
 * years, the role and their number. A hairline under the open card fills
 * while it has the floor, then the next one opens. Point at a card, or
 * click it, and it opens; the others close around it.
 *
 * One file, React only. Paste it anywhere in a React 18+ project.
 *
 *   <RoleCards roles={[{ years: "2022 – Now", role: "Staff engineer", where: "Lisbon", tags: ["Platform"] }]} />
 *
 * Props
 *   roles     { years, role, where, tags }[]                          three roles
 *   accent    the colour of the hairline that fills                   "#b6c8da"
 *   interval  how long a card keeps the floor, in seconds             2.6
 *   direction "column" (stacked, 360px wide) or "row" (side by side,
 *             for a space at least 640px wide)                        "column"
 *   onOpen    called with the index of the card that opened
 *   sound     a tick when you open a card                             true
 *   autoplay  the cards take turns while nobody is on them, with the mouse
 *             or the keyboard, and until somebody chooses one;
 *             set false in your app                                   true
 *
 * Keyboard: Tab to a card, Enter or Space opens it, the arrows move to the
 * next or the previous one.
 * Reduced motion: no turns and no sliding; a click still opens a card.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type ReactNode } from "react";

type Role = { years: string; role: string; where: ReactNode; tags: ReactNode[] };
type Props = {
  roles?: Role[];
  accent?: string;
  interval?: number;
  direction?: "column" | "row";
  onOpen?: (index: number) => void;
  sound?: boolean;
  autoplay?: boolean;
};

const ROLES: Role[] = [
  { years: "2021 – Now", role: "Art director", where: "Independent, in Milan and on set", tags: ["Identity", "Film"] },
  { years: "2018 – 2021", role: "Design lead, Norda", where: "Copenhagen", tags: ["Product", "Systems"] },
  { years: "2014 – 2018", role: "Designer, Halvar", where: "Oslo", tags: ["Editorial", "Type"] },
];
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);

/* ------------------------------------------------------------------ sound
   A tiny synthesized tick. Silent when `sound` is false, when the page is
   muted (html[data-cd-mute="1"]) and until the visitor has touched the page.
   To make the block silent for good, delete this hook and its calls. */
function useTick(on: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return useCallback(
    (f: number) => {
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
        o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.04);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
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

export default function RoleCards({
  roles = ROLES,
  accent = "#b6c8da",
  interval = 2.6,
  direction = "column",
  onOpen,
  sound = true,
  autoplay = true,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);
  const tick = useTick(sound);
  const N = Math.max(1, roles.length);
  const live = useRef({ interval, autoplay, N, onOpen });
  live.current = { interval, autoplay, N, onOpen };
  /** when the mouse last opened a card: the turns wait 6 s after that */
  const touched = useRef(-1e9);
  /** somebody chose a card with a click, a tap or a key: no more turns */
  const chosen = useRef(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let t = 0, raf = 0, prev = 0, seen = true, over = false, focus = false;
    const loop = (now: number) => {
      raf = 0;
      const dt = Math.min(50, now - (prev || now));
      prev = now;
      const L = live.current;
      if (L.autoplay && !chosen.current && !over && !focus && now - touched.current > 6000) {
        t += dt / 1000;
        if (t >= L.interval) { t = 0; setOpen((o) => (o + 1) % L.N); }
      } else t = 0;
      el.style.setProperty("--rcd-p", Math.min(1, t / Math.max(0.2, L.interval)).toFixed(4));
      if (seen && !document.hidden && !reduced.matches) raf = requestAnimationFrame(loop);
      else prev = 0;
    };
    const go = () => { if (!raf && seen && !document.hidden && !reduced.matches) raf = requestAnimationFrame(loop); };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") over = true; };
    const leave = () => { over = false; };
    const focusin = () => { focus = true; };
    const focusout = (e: FocusEvent) => { focus = el.contains(e.relatedTarget as Node | null); };
    el.addEventListener("pointerenter", enter); el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", focusin); el.addEventListener("focusout", focusout);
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
      el.removeEventListener("pointerenter", enter); el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focusin); el.removeEventListener("focusout", focusout);
    };
  }, []);

  /** `quiet`: opened by the mouse passing over it, not chosen */
  const pick = (i: number, quiet = false) => {
    if (!quiet) chosen.current = true;
    touched.current = typeof performance !== "undefined" ? performance.now() : 0;
    if (i === open) return;
    setOpen(i);
    onOpen?.(i);
    if (!quiet) tick(1300 + i * 160);
  };
  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (open + d + N) % N;
    pick(n);
    e.currentTarget.querySelectorAll<HTMLButtonElement>(".rcd-card")[n]?.focus();
  };

  return (
    <div ref={root} className={`rcd-root${direction === "row" ? " rcd-row" : ""}`} role="group" aria-label="Roles" style={{ "--rcd-accent": accent } as CSSProperties} onKeyDown={onKey}>
      <style>{css}</style>
      {roles.map((r, i) => (
        <button
          key={`${r.years}-${r.role}`}
          type="button"
          className={`rcd-card${i === open ? " rcd-open" : ""}`}
          aria-pressed={i === open}
          onClick={() => pick(i)}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") pick(i, true); }}
        >
          <span className="rcd-years">{r.years}</span>
          <span className="rcd-name">{r.role}</span>
          <span className="rcd-where">{r.where}</span>
          <span className="rcd-tags">{r.tags.map((t, k) => <i key={k}>{t}</i>)}</span>
          <svg className="rcd-burst" viewBox="0 0 40 40" aria-hidden="true">
            {RAYS.map((a) => <path key={a} d="M20 3.2 21.7 12.4h-3.4Z" transform={`rotate(${a} 20 20)`} />)}
          </svg>
          <span className="rcd-num">{String(i + 1).padStart(2, "0")}</span>
          <span className="rcd-line" aria-hidden="true"><i /></span>
        </button>
      ))}
    </div>
  );
}

const css = `
.rcd-root,.rcd-root *,.rcd-root *::before,.rcd-root *::after{box-sizing:border-box}
.rcd-root{--rcd-p:0;display:flex;flex-direction:column;gap:8px;width:360px;max-width:100%;color:#fff;font:inherit;line-height:1.2;letter-spacing:normal;text-align:left}
.rcd-root svg{max-width:none}
.rcd-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;flex:none;width:100%;height:60px;margin:0;padding:13px 18px;border:0;border-radius:10px;background:#0f1113;color:inherit;font:inherit;line-height:1.2;letter-spacing:normal;text-transform:none;text-align:left;cursor:pointer;overflow:hidden;appearance:none;-webkit-appearance:none;
  transition:height .6s cubic-bezier(.3,.9,.2,1),flex-grow .6s cubic-bezier(.3,.9,.2,1),background .4s;-webkit-tap-highlight-color:transparent}
.rcd-card.rcd-open{height:148px;background:#15181b}
.rcd-card:focus-visible{outline:2px solid #0b0b0b;outline-offset:2px}
.rcd-card:active{scale:.985}
.rcd-years{flex:none;font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:11px;line-height:14px;color:rgba(255,255,255,.5);font-variant-numeric:tabular-nums}
.rcd-name{flex:none;max-width:calc(100% - 34px);margin-top:3px;font-size:17px;line-height:20px;font-weight:500;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:font-size .6s cubic-bezier(.3,.9,.2,1),margin .6s cubic-bezier(.3,.9,.2,1)}
.rcd-open .rcd-name{font-size:22px;line-height:26px;margin-top:6px}
.rcd-where{flex:none;margin-top:5px;font-size:12.5px;line-height:16px;color:rgba(255,255,255,.5);white-space:nowrap;opacity:0;transform:translateY(5px);transition:opacity .25s,transform .5s cubic-bezier(.2,.8,.2,1)}
.rcd-tags{position:absolute;left:18px;bottom:16px;display:flex;gap:6px;opacity:0;transform:translateY(6px);transition:opacity .25s,transform .5s cubic-bezier(.2,.8,.2,1)}
.rcd-tags i{display:grid;place-items:center;height:28px;line-height:1;padding:0 14px;border-radius:14px;box-shadow:0 0 0 1px rgba(255,255,255,.42) inset;font-style:normal;font-size:12.5px}
.rcd-burst{position:absolute;right:16px;top:14px;width:26px;height:26px;fill:rgba(255,255,255,.44);opacity:0;scale:.4;transition:opacity .3s,scale .6s cubic-bezier(.3,1.4,.5,1);animation:rcd-spin 7s linear infinite;animation-play-state:paused}
.rcd-num{position:absolute;right:18px;top:15px;line-height:14px;font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:11px;color:rgba(255,255,255,.5);transition:opacity .3s}
.rcd-open .rcd-where,.rcd-open .rcd-tags{opacity:1;transform:none;transition-delay:.16s}
.rcd-open .rcd-burst{opacity:1;scale:1;animation-play-state:running}
.rcd-open .rcd-num{opacity:0}
.rcd-line{position:absolute;left:0;right:0;bottom:0;height:2px;overflow:hidden}
.rcd-line i{display:block;width:100%;height:100%;background:var(--rcd-accent,#b6c8da);transform-origin:0 50%;transform:scaleX(0)}
.rcd-open .rcd-line i{transform:scaleX(var(--rcd-p))}
@keyframes rcd-spin{to{transform:rotate(360deg)}}

/* side by side, for a wide space */
.rcd-row{flex-direction:row;width:100%}
.rcd-row .rcd-card{flex:1 1 0;min-width:0;width:auto;height:190px;padding:22px 24px}
.rcd-row .rcd-card.rcd-open{flex-grow:2.05;height:190px}
.rcd-row .rcd-num{top:auto;bottom:22px;right:24px}
.rcd-row .rcd-tags{left:24px;bottom:22px}
.rcd-row .rcd-burst{right:22px;top:20px}

@media (prefers-reduced-motion:reduce){
  .rcd-card,.rcd-name,.rcd-where,.rcd-tags,.rcd-burst{transition:none;animation:none}
  .rcd-open .rcd-line i{transform:scaleX(1)}
}
`;
