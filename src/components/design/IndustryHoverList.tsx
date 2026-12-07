"use client";
// Construct Design · industry-hover-list. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=industry-hover-list

/**
 * INDUSTRY HOVER LIST
 *
 * A dark "where we work" panel: a tall photo on the left and, on the right, a small dotted label, a two-line
 * head and a list of rows, each a square thumbnail, a name and an arrow. Every row waits dim. Point at one and
 * the big photo crossfades to it (settling from a slight zoom), the row turns white, its arrow slides in and a
 * white underline draws across it; the photo's corner tag counts the row ("02 / 05"). Left alone the list
 * walks itself, row by row, while it is on screen. Up to 420px wide; built from the Ferrant website.
 *
 * One file, React only. Paste it anywhere in a React 18+ project. Photos are your own URLs, portrait is best.
 *
 *   <IndustryHoverList onPick={(i, row) => router.push(`/industries/${row.name}`)} />
 *   <IndustryHoverList label="Sectors" title={["Built for", "your sector"]} rows={[{ name: "Rail", img: "/rail.webp" }]} />
 *
 * Props
 *   rows      the list, { name, img }; the img fills the photo and the          five rows (Automotive, Tooling,
 *             thumbnail                                                       Construction, Moulds & Dies, Energy)
 *   label     the small dotted label                                          "Applications"
 *   title     the head, one string per line                                   ["Explore Applications", "By Industry"]
 *   start     the row it opens on                                             0
 *   tone      "graphite" (cool dark), "ink" (black) or "bronze" (warm dark)   "graphite"
 *   side      the photo on the "left" or the "right"                          "left"
 *   autoplay  walks the rows while on screen, holds 6 s after a touch         true
 *   sound     a soft tick when the row changes (only after a first click)     true
 *   onPick    called with the index and row when someone clicks it            none
 *
 * Keys: Up and Down move through the rows (focus follows), Enter or Space picks. Reduced motion: no autoplay,
 * the photo swaps without the zoom and nothing slides.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";

export type IndustryRow = { name: string; img: string };
export type IndustryHoverListProps = {
  rows?: IndustryRow[];
  label?: string;
  title?: string[];
  start?: number;
  tone?: "graphite" | "ink" | "bronze";
  side?: "left" | "right";
  autoplay?: boolean;
  sound?: boolean;
  onPick?: (index: number, row: IndustryRow) => void;
};

const P = "/design/components/industry-hover-list/";
const ROWS: IndustryRow[] = [
  { name: "Automotive", img: P + "automotive.webp" },
  { name: "Tooling", img: P + "tooling.webp" },
  { name: "Construction", img: P + "stone.webp" },
  { name: "Moulds & Dies", img: P + "moulds.webp" },
  { name: "Energy", img: P + "energy.webp" },
];
const TONES = { graphite: ["#1f2123", "#2b2e31"], ink: ["#121212", "#222"], bronze: ["#231d18", "#3a2e24"] };
const wrap = (i: number, n: number) => ((i % n) + n) % n;

export default function IndustryHoverList({
  rows = ROWS,
  label = "Applications",
  title = ["Explore Applications", "By Industry"],
  start = 0,
  tone = "graphite",
  side = "left",
  autoplay = true,
  sound = true,
  onPick,
}: IndustryHoverListProps) {
  const list = rows.length ? rows : ROWS;
  const n = list.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(() => wrap(start, n));
  const held = useRef(-1e9);
  const vis = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const live = useRef({ sound });
  live.current = { sound };

  const tick = useCallback((f = 1200) => {
    if (!live.current.sound || document.documentElement.dataset.cdMute === "1") return;
    try {
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = audio.current ?? (audio.current = new Ctx());
      if (ctx.state === "suspended") void ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.045);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.06);
    } catch {
      /* no sound */
    }
  }, []);
  useEffect(() => () => void audio.current?.close(), []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(([e]) => (vis.current = e.isIntersecting));
    io.observe(root);
    if (!autoplay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => io.disconnect();
    const id = window.setInterval(() => {
      if (vis.current && !document.hidden && performance.now() - held.current > 6000) setCur((c) => wrap(c + 1, n));
    }, 2200);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, [autoplay, n]);

  const pick = (i: number, sound = true) => {
    held.current = performance.now();
    if (i !== cur && sound) tick(980 + i * 110);
    setCur(i);
  };
  const keys = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = wrap(cur + (e.key === "ArrowDown" ? 1 : -1), n);
    pick(i);
    e.currentTarget.querySelectorAll("button")[i]?.focus();
  };
  const [g1, g2] = TONES[tone] ?? TONES.graphite;
  const pad = (v: number) => String(v).padStart(2, "0");

  return (
    <div ref={rootRef} className={`ihl-root${side === "right" ? " ihl-flip" : ""}`} style={{ "--ihl-g1": g1, "--ihl-g2": g2 } as CSSProperties}>
      <style>{CSS}</style>
      <div className="ihl-ph" aria-hidden="true">
        {list.map((r, i) => (
          <img key={r.name + i} src={r.img} alt="" width={330} height={450} decoding="async" draggable={false} data-on={i === cur || undefined} />
        ))}
        <span className="ihl-tag">
          <b key={cur}>{pad(cur + 1)}</b> / {pad(n)}
        </span>
      </div>
      <div className="ihl-p">
        <p className="ihl-k">{label}</p>
        <h3 className="ihl-h">
          {title.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </h3>
        <ul className="ihl-l" onKeyDown={keys}>
          {list.map((r, i) => (
            <li key={r.name + i}>
              <button
                type="button"
                aria-pressed={i === cur}
                onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)}
                onFocus={() => pick(i, false)}
                onClick={() => {
                  pick(i);
                  onPick?.(i, r);
                }}
              >
                <img src={r.img} alt="" width={40} height={40} decoding="async" draggable={false} />
                <span>{r.name}</span>
                <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 11l6-6M6 5h5v5" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const CSS = `
.ihl-root{position:relative;display:grid;grid-template-columns:38% 1fr;width:min(100%,420px);aspect-ratio:420/310;container-type:inline-size;border-radius:20px;overflow:hidden;color:#fff;font-family:inherit;line-height:1.25;
  background:radial-gradient(70% 60% at 85% 0%,var(--ihl-g2),transparent 70%),var(--ihl-g1);box-shadow:0 20px 44px -26px rgba(0,0,0,.6)}
.ihl-flip{grid-template-columns:1fr 38%}
.ihl-flip .ihl-ph{order:2}
.ihl-root *,.ihl-root *::before,.ihl-root *::after{box-sizing:border-box}
.ihl-root :where(button){font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent}
.ihl-root :where(p,h3,ul,li){margin:0;padding:0;list-style:none;font-size:inherit;font-weight:inherit}
.ihl-root :where(button):focus-visible{outline:2px solid #fff;outline-offset:2px;border-radius:6px}
.ihl-ph{position:relative;overflow:hidden;background:#2b3036}
.ihl-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transform:scale(1.1);transition:opacity .65s ease,transform 1.5s cubic-bezier(.2,.8,.2,1)}
.ihl-ph img[data-on]{opacity:1;transform:none}
.ihl-ph::after{content:"";position:absolute;inset:auto 0 0 0;height:30%;background:linear-gradient(180deg,transparent,rgba(0,0,0,.55))}
.ihl-tag{position:absolute;left:4.5cqi;bottom:4cqi;z-index:1;font-size:max(10px,2.6cqi);letter-spacing:.04em;color:rgba(255,255,255,.7);font-variant-numeric:tabular-nums}
.ihl-tag b{display:inline-block;color:#fff;font-weight:600;animation:ihl-up .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes ihl-up{from{opacity:0;transform:translateY(60%)}}
.ihl-p{padding:6cqi 6cqi 3.5cqi 6.5cqi;display:flex;flex-direction:column;min-width:0}
.ihl-k{display:flex;align-items:center;gap:1.6cqi;font-size:max(10px,2.6cqi);font-weight:500;opacity:.9}
.ihl-k::before{content:"";width:1.3cqi;height:1.3cqi;min-width:4px;min-height:4px;border-radius:50%;background:currentColor}
.ihl-h{margin-top:2.2cqi;font-size:max(14px,4.7cqi);font-weight:500;letter-spacing:-.02em;line-height:1.18}
.ihl-h span{display:block}
.ihl-l{margin-top:auto;padding-top:3cqi}
.ihl-l li{border-bottom:1px solid rgba(255,255,255,.08)}
.ihl-l button{position:relative;width:100%;display:grid;grid-template-columns:7cqi 1fr auto;align-items:center;gap:3cqi;height:max(28px,8.5cqi);color:rgba(255,255,255,.42);font-size:max(11px,3.15cqi);font-weight:500;transition:color .35s}
.ihl-l img{width:7cqi;height:7cqi;min-width:20px;min-height:20px;border-radius:3px;object-fit:cover;opacity:.42;transition:opacity .35s}
.ihl-l span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.ihl-l svg{width:max(11px,3cqi);margin-right:.5cqi;opacity:0;transform:translate(-5px,5px);transition:opacity .3s,transform .4s cubic-bezier(.2,.8,.2,1)}
.ihl-l button::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1.5px;background:#fff;transform:scaleX(0);transform-origin:left;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.ihl-l button[aria-pressed="true"]{color:#fff}
.ihl-l button[aria-pressed="true"] img{opacity:1}
.ihl-l button[aria-pressed="true"] span{transform:translateX(2px)}
.ihl-l button[aria-pressed="true"] svg{opacity:1;transform:none}
.ihl-l button[aria-pressed="true"]::after{transform:none}
@media (prefers-reduced-motion: reduce){.ihl-root *,.ihl-root *::before,.ihl-root *::after{animation:none!important;transition:none!important}}
`;
