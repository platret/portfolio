"use client";
// Construct Design · channel-rail. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=channel-rail

/**
 * CHANNEL RAIL
 *
 * A rail of live channels that runs off both edges. The card in the middle is
 * the live one: it rises and grows, a LIVE tag with a pulsing dot appears,
 * its follower count ticks up and its caption fades in under the photo in
 * white and grey. Every few seconds the next card glides to the middle and
 * goes live, and the one before sinks back into the row.
 *
 * Drag it (it follows the hand 1:1, then snaps to the nearest card and keeps
 * your speed, with a small spring), use the ‹ › buttons, click a side card to
 * bring it in, or Tab to the rail and use the arrow keys. It is an endless
 * loop, so there is no end to hit. Hover a card to lift it.
 *
 * Left alone it steps on its own; any pointer, touch or key pauses that for
 * 6 s. It stops off screen and in a hidden tab.
 *
 * One file, React only. It fills its parent: give the parent a size
 * (it looks right from 360×260 up to about 720×480).
 *
 *   <div style={{ height: 340 }}>
 *     <ChannelRail onLive={(c) => setNowPlaying(c.title)} />
 *   </div>
 *
 * Props
 *   channels  { kind: "photo" | "talk", image?, crop?, tag, title, sub, followers }[]   five live-music channels
 *   only      "all" | "photos": leave the forum cards out                              "all"
 *   interval  seconds between self-play steps                                         4.5
 *   autoplay  step on its own while nobody is there                                   true
 *   label     the heading                                                             "Live channels"
 *   onLive    called with the channel that just went live
 *   sound     a soft tick as a card lands under your hand (silent under <html data-cd-mute="1">)  true
 *
 * Keyboard: ← / → change channel, Home / End jump to the first and last; the
 * new live channel is announced. Touch: horizontal drags move the rail,
 * vertical swipes still scroll the page (touch-action: pan-y).
 * Reduced motion: no self-play, no ticking, no pulse; cards jump into place.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from "react";

export type Channel = { kind: "photo" | "talk"; image?: string; crop?: string; tag: string; title: string; sub: string; followers?: number; meta?: string; id?: string };
type Props = {
  channels?: Channel[];
  only?: "all" | "photos";
  interval?: number;
  autoplay?: boolean;
  label?: string;
  onLive?: (c: Channel) => void;
  /** called when the live card is pressed, or Enter is pressed on the rail */
  onOpen?: (c: Channel) => void;
  /** the word in the live tag */
  liveLabel?: string;
  /** what one card is called, for screen readers */
  noun?: string;
  sound?: boolean;
};

const P = "/design/components/channel-rail/";
const CHANNELS: Channel[] = [
  { kind: "photo", image: P + "blue.webp", crop: "50% 22%", tag: "Live set", title: "Ines Barra, vinyl", sub: "until the sun is up", followers: 1_184_310 },
  { kind: "talk", tag: "Forum", title: "How Sampling Built House", sub: "Discussion", followers: 3_912_448 },
  { kind: "photo", image: P + "orange.webp", crop: "50% 64%", tag: "Lessons", title: "Kofi Adu, lessons", sub: "for first-time DJs", followers: 2_904_118 },
  { kind: "photo", image: P + "green.webp", crop: "50% 34%", tag: "Tickets", title: "Noor Sethi, live", sub: "from the rooftop", followers: 1_612_905 },
  { kind: "talk", tag: "Forum", title: "Vinyl or USB: the Long Debate", sub: "Discussion", followers: 846_201 },
];
const IDLE_MS = 6000;
const SPAN = 3;
const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}m` : `${(n / 1e3).toFixed(1)}k`);

function useBlip(on: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return useCallback(() => {
    if (!on || typeof window === "undefined") return;
    if (document.documentElement.dataset.cdMute === "1") return;
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const a = (ctx.current ??= new AC());
      if (a.state === "suspended") void a.resume();
      const t = a.currentTime;
      const amp = a.createGain();
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(0.026, t + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      amp.connect(a.destination);
      const o = a.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(1500, t);
      o.frequency.exponentialRampToValueAtTime(980, t + 0.028);
      o.connect(amp);
      o.start(t);
      o.stop(t + 0.04);
    } catch {
      /* no sound is fine */
    }
  }, [on]);
}

const css = `
.chr-root{container-type:size;position:relative;width:100%;height:100%;min-height:260px;max-width:760px;max-height:500px;margin:auto;overflow:hidden;
  font-family:inherit;color:#f4f4f6;-webkit-font-smoothing:antialiased;
  --chr-cw:clamp(118px,33cqi,230px);--chr-gap:clamp(8px,2.2cqi,14px);--chr-step:calc(var(--chr-cw) + var(--chr-gap));
  --chr-spring:cubic-bezier(.3,1.32,.5,1);--chr-ease:cubic-bezier(.22,1,.36,1)}
.chr-root *{box-sizing:border-box}
.chr-head{position:absolute;left:4px;right:4px;top:0;height:30px;display:flex;align-items:center;justify-content:space-between;z-index:2}
.chr-h{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:400;letter-spacing:-.015em}
.chr-h i{width:7px;height:7px;border-radius:50%;background:#ff3d2e;box-shadow:0 0 0 3px rgba(255,61,46,.22)}
.chr-h small{font-size:inherit;color:rgba(255,255,255,.42)}
.chr-arrows{display:flex;gap:6px}
.chr-btn{all:unset;box-sizing:border-box;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:#fff;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);transition:background .2s ease,transform .2s var(--chr-ease)}
.chr-btn:hover{background:rgba(255,255,255,.1)}
.chr-btn:active{transform:scale(.92)}
.chr-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.chr-btn svg{width:9px;height:9px}
.chr-rail{position:absolute;left:0;right:0;top:40px;bottom:0;touch-action:pan-y;cursor:grab;outline:none;
  -webkit-mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent)}
.chr-rail[data-drag="1"]{cursor:grabbing}
.chr-rail:focus-visible{-webkit-mask-image:none;mask-image:none;box-shadow:inset 0 0 0 2px rgba(255,255,255,.5);border-radius:12px}
.chr-track{position:absolute;left:50%;top:0;bottom:0;width:0;transform:translate3d(calc(var(--chr-p) * var(--chr-step) * -1 - var(--chr-cw) / 2),0,0);will-change:transform}
.chr-meas{position:absolute;width:var(--chr-step);height:0;visibility:hidden}
.chr-card{position:absolute;bottom:0;left:calc(var(--i) * var(--chr-step));width:var(--chr-cw);height:72%;transition:height .8s var(--chr-spring);user-select:none;-webkit-user-select:none}
.chr-card[data-live="1"]{height:100%}
.chr-lift{position:absolute;inset:0;transition:transform .45s var(--chr-spring)}
.chr-card:hover .chr-lift{transform:translateY(-8px)}
.chr-card[data-live="1"]:hover .chr-lift{transform:translateY(-5px)}
.chr-face{position:absolute;inset:0;border-radius:14px;overflow:hidden;background:#19191b;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);transition:bottom .8s var(--chr-spring),box-shadow .45s var(--chr-ease)}
.chr-card[data-live="1"] .chr-face{bottom:clamp(40px,17%,64px)}
.chr-card[data-kind="talk"][data-live="1"] .chr-face{bottom:0}
.chr-card:hover .chr-face{box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 24px 40px -22px rgba(0,0,0,.95)}
.chr-ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;transform:scale(1.04);transition:transform 1.2s var(--chr-ease)}
.chr-card[data-live="1"] .chr-ph{transform:none}
.chr-shade{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,.2),transparent 26%,transparent 55%,rgba(0,0,0,.6));transition:opacity .5s}
.chr-card[data-live="1"] .chr-shade{opacity:.4}
.chr-top{position:absolute;left:9px;right:9px;top:9px;display:flex;justify-content:space-between;align-items:center;gap:4px}
.chr-glass{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:999px;font-size:9.5px;white-space:nowrap;
  background:rgba(14,14,16,.42);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.15);font-variant-numeric:tabular-nums}
.chr-livetag{letter-spacing:.14em;font-weight:500;font-size:8.5px;padding:0 8px 0 5px}
.chr-dot{position:relative;width:11px;height:11px;border-radius:50%;box-shadow:inset 0 0 0 1.3px #fff;display:grid;place-items:center;flex:none}
.chr-dot::after{content:"";width:4.5px;height:4.5px;border-radius:50%;background:#ff3d2e}
.chr-dot::before{content:"";position:absolute;inset:-1px;border-radius:50%;animation:chr-pulse 1.6s ease-out infinite}
@keyframes chr-pulse{0%{box-shadow:0 0 0 0 rgba(255,61,46,.6)}100%{box-shadow:0 0 0 7px rgba(255,61,46,0)}}
.chr-swap{display:grid}
.chr-swap>*{grid-area:1/1;transition:opacity .4s ease,transform .5s var(--chr-ease)}
.chr-top>.chr-swap:last-child{justify-items:end}
.chr-card:not([data-live="1"]) .chr-on,.chr-card[data-live="1"] .chr-off{opacity:0;transform:translateY(3px)}
.chr-over{position:absolute;left:11px;right:11px;bottom:11px;transition:opacity .4s ease,transform .6s var(--chr-ease)}
.chr-card[data-live="1"][data-kind="photo"] .chr-over{opacity:0;transform:translateY(8px)}
.chr-tag{display:inline-block;font-size:8.5px;font-weight:500;letter-spacing:.07em;text-transform:uppercase;padding:4px 6px;border-radius:5px;background:rgba(14,14,16,.5)}
.chr-ttl{margin:7px 0 0;font-size:clamp(13px,3.7cqi,22px);font-weight:400;line-height:1.06;letter-spacing:-.03em}
.chr-icon{width:15px;height:15px}
.chr-fol{display:inline-flex;margin-top:9px;height:22px;align-items:center;padding:0 8px;border-radius:999px;background:rgba(255,255,255,.1);font-size:9.5px;color:rgba(255,255,255,.8);font-variant-numeric:tabular-nums}
.chr-stack{display:flex;margin-bottom:9px}
.chr-stack img{width:22px;height:22px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px #19191b;margin-right:-7px}
.chr-cap{position:absolute;left:0;right:0;bottom:0;height:clamp(40px,17%,64px);display:flex;flex-direction:column;justify-content:flex-end;
  font-size:clamp(14px,3.9cqi,24px);line-height:1.08;letter-spacing:-.03em;font-weight:400;opacity:0;transform:translateY(-10px);transition:opacity .35s ease,transform .6s var(--chr-ease);pointer-events:none}
.chr-card[data-live="1"] .chr-cap{opacity:1;transform:none;transition-delay:.2s,.15s}
.chr-cap span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chr-cap span+span{color:rgba(255,255,255,.42);font-weight:300}
.chr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion:reduce){
  .chr-card,.chr-face,.chr-lift,.chr-ph,.chr-cap,.chr-over,.chr-swap>*{transition:none !important}
  .chr-dot::before{animation:none}
}
`;

const Chev = ({ d }: { d: "l" | "r" }) => (
  <svg viewBox="0 0 8 8" aria-hidden="true">
    <path d={d === "r" ? "M3 1.3L5.7 4 3 6.7" : "M5 1.3L2.3 4 5 6.7"} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default function ChannelRail({ channels = CHANNELS, only = "all", interval = 4.5, autoplay = true, label = "Live channels", onLive, onOpen, liveLabel = "LIVE", noun = "channel", sound = true }: Props) {
  const list = only === "photos" ? channels.filter((c) => c.kind === "photo") : channels;
  const N = Math.max(1, list.length);
  const mod = (i: number) => ((i % N) + N) % N;
  const start = Math.min(only === "photos" ? 1 : 2, N - 1); // the orange portrait goes live first
  const faces = channels.filter((c) => c.kind === "photo" && c.image);

  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const meas = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(start);
  const [extra, setExtra] = useState(0);
  const [dragging, setDragging] = useState(false);
  const blip = useBlip(sound);
  const blipRef = useRef(blip);
  blipRef.current = blip;
  const onLiveRef = useRef(onLive);
  onLiveRef.current = onLive;
  const listRef = useRef(list);
  listRef.current = list;
  const S = useRef({ pos: start, vel: 0, target: start, user: false, last: 0, lastInput: -1e9, visible: true, reduced: false, raf: 0, live: start });
  const drag = useRef({ armed: false, on: false, id: -1, x0: 0, p0: 0, lx: 0, lt: 0, v: 0, moved: false });
  const kick = useRef<() => void>(() => {});

  const touch = useCallback(() => {
    S.current.lastInput = performance.now();
  }, []);
  const go = useCallback((t: number, user: boolean) => {
    const s = S.current;
    s.target = Math.round(t);
    s.user = user;
    if (user) s.lastInput = performance.now();
    if (s.reduced) {
      s.pos = s.target;
      s.vel = 0;
    }
    kick.current();
  }, []);

  useEffect(() => {
    const s = S.current;
    const el = root.current;
    const tr = track.current;
    if (!el || !tr) return;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - (s.last || now)) / 1000);
      s.last = now;
      if (!drag.current.on) {
        const a = 74 * (s.target - s.pos) - 13.5 * s.vel; // a hair under critical: a small overshoot
        s.vel += a * dt;
        s.pos += s.vel * dt;
        if (Math.abs(s.target - s.pos) < 0.0006 && Math.abs(s.vel) < 0.004) {
          s.pos = s.target;
          s.vel = 0;
        }
      }
      tr.style.setProperty("--chr-p", s.pos.toFixed(4));
      const c = Math.round(s.pos);
      if (c !== s.live) {
        s.live = c;
        setLive(c);
        const l = listRef.current;
        const ch = l[((c % l.length) + l.length) % l.length];
        if (ch) onLiveRef.current?.(ch);
        if (s.user) blipRef.current();
      }
      if ((drag.current.on || s.pos !== s.target) && s.visible) s.raf = requestAnimationFrame(frame);
      else s.raf = 0;
    };
    kick.current = () => {
      if (!s.raf && s.visible) {
        s.last = 0;
        s.raf = requestAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([x]) => {
      s.visible = !!x?.isIntersecting;
      if (s.visible) kick.current();
    });
    io.observe(el);
    kick.current();
    return () => {
      io.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const s = S.current;
    const id = window.setInterval(() => {
      if (s.reduced || !s.visible || document.hidden || drag.current.on) return;
      if (performance.now() - s.lastInput < IDLE_MS) return;
      go(s.target + 1, false);
    }, Math.max(2, interval) * 1000);
    return () => window.clearInterval(id);
  }, [autoplay, interval, go]);

  /* the live card's count ticks up (reset when a new card goes live) */
  useEffect(() => setExtra(0), [live]);
  useEffect(() => {
    const s = S.current;
    let seed = 5;
    const id = window.setInterval(() => {
      if (s.reduced || !s.visible || document.hidden) return;
      seed = (seed * 16807) % 2147483647;
      setExtra((e) => e + 1 + (seed % 9));
    }, 820);
    return () => window.clearInterval(id);
  }, []);

  const step = () => meas.current?.offsetWidth || 160;
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    touch();
    const d = drag.current;
    Object.assign(d, { armed: true, on: false, moved: false, id: e.pointerId, x0: e.clientX, lx: e.clientX, lt: performance.now(), p0: S.current.pos, v: 0 });
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    touch();
    const d = drag.current;
    if (!d.armed || e.pointerId !== d.id) return;
    if (!d.on) {
      if (Math.abs(e.clientX - d.x0) < 6) return;
      Object.assign(d, { on: true, moved: true, x0: e.clientX, p0: S.current.pos });
      S.current.vel = 0;
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* fine */
      }
      kick.current();
      return;
    }
    const st = step();
    const now = performance.now();
    d.v = d.v * 0.6 + ((-(e.clientX - d.lx) / st) * 1000 / Math.max(1, now - d.lt)) * 0.4;
    d.lx = e.clientX;
    d.lt = now;
    S.current.pos = d.p0 - (e.clientX - d.x0) / st;
    S.current.user = true;
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    d.armed = false;
    if (!d.on) return;
    d.on = false;
    setDragging(false);
    S.current.vel = d.v;
    go(S.current.pos + Math.max(-2.2, Math.min(2.2, d.v * 0.2)), true);
  };
  const onClickCapture = (e: RMouseEvent) => {
    if (drag.current.moved) {
      e.stopPropagation();
      drag.current.moved = false;
    }
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = S.current;
    if (e.key === "ArrowRight") go(s.target + 1, true);
    else if (e.key === "ArrowLeft") go(s.target - 1, true);
    else if (e.key === "Home") go(s.target - mod(s.target), true);
    else if (e.key === "End") go(s.target - mod(s.target) + N - 1, true);
    else if (e.key === "Enter" && onOpen) onOpen(list[mod(s.target)]!);
    else return;
    e.preventDefault();
  };

  const slots: number[] = [];
  for (let i = live - SPAN; i <= live + SPAN; i++) slots.push(i);
  const liveCh = list[mod(live)]!;

  return (
    <div ref={root} className="chr-root" onPointerMove={touch} onPointerDown={touch}>
      <style>{css}</style>
      <div className="chr-head">
        <p className="chr-h">
          <i aria-hidden="true" />
          {label} <small>({list.length})</small>
        </p>
        <div className="chr-arrows">
          <button type="button" className="chr-btn" aria-label={`Previous ${noun}`} onClick={() => go(S.current.target - 1, true)}>
            <Chev d="l" />
          </button>
          <button type="button" className="chr-btn" aria-label={`Next ${noun}`} onClick={() => go(S.current.target + 1, true)}>
            <Chev d="r" />
          </button>
        </div>
      </div>
      <div
        className="chr-rail"
        data-drag={dragging ? "1" : "0"}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${label}. Left and right arrows change ${noun}${onOpen ? ", Enter opens it" : ""}.`}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={onClickCapture}
        onKeyDown={onKey}
      >
        <div ref={track} className="chr-track" style={{ "--chr-p": start } as CSSProperties}>
          <div ref={meas} className="chr-meas" aria-hidden="true" />
          {slots.map((i) => {
            const k = mod(i);
            const ch = list[k]!;
            const isLive = i === live;
            const count = ch.followers === undefined ? undefined : ch.followers + (isLive ? extra : 0);
            return (
              <div
                key={i}
                className="chr-card"
                data-live={isLive ? "1" : "0"}
                data-kind={ch.kind}
                role="group"
                aria-roledescription="slide"
                aria-label={`${ch.title} ${ch.sub}${isLive ? `, ${liveLabel.toLowerCase()}` : ""}`}
                aria-hidden={Math.abs(i - live) > 1 ? true : undefined}
                onClick={() => (isLive ? onOpen?.(ch) : go(i, true))}
                style={{ "--i": i, cursor: isLive && onOpen ? "pointer" : undefined } as CSSProperties}
              >
                <div className="chr-lift">
                  <div className="chr-face">
                    {ch.kind === "photo" && ch.image && (
                      <>
                        <img className="chr-ph" src={ch.image} alt="" draggable={false} style={{ objectPosition: ch.crop ?? "50% 40%" }} />
                        <div className="chr-shade" />
                      </>
                    )}
                    <div className="chr-top">
                      <span className="chr-swap">
                        <span className="chr-off">
                          {ch.kind === "photo" ? (
                            <span className="chr-tag">{ch.tag}</span>
                          ) : (
                            <svg className="chr-icon" viewBox="0 0 18 18" aria-hidden="true">
                              <circle cx="9" cy="9" r="7.4" fill="none" stroke="#fff" strokeWidth="1.4" />
                              <path d="M9 1.6a7.4 7.4 0 0 1 0 14.8z" fill="#fff" />
                            </svg>
                          )}
                        </span>
                        <span className="chr-glass chr-livetag chr-on">
                          <span className="chr-dot" />
                          {liveLabel}
                        </span>
                      </span>
                      <span className="chr-swap">
                        <span className="chr-glass chr-off" style={ch.kind === "talk" ? { visibility: "hidden" } : undefined}>{count === undefined ? ch.meta : compact(count)}</span>
                        <span className="chr-glass chr-on">{count === undefined ? ch.meta : count.toLocaleString("en-US")}</span>
                      </span>
                    </div>
                    <div className="chr-over">
                      {ch.kind === "talk" && (
                        <div className="chr-stack" aria-hidden="true">
                          {faces.slice(0, 3).map((f, j) => (
                            <img key={j} src={f.image} alt="" draggable={false} style={{ objectPosition: f.crop }} />
                          ))}
                        </div>
                      )}
                      <p className="chr-ttl">{ch.kind === "talk" ? ch.title : `${ch.title.split(",")[0]}`}</p>
                      {ch.kind === "talk" && count !== undefined && <span className="chr-fol">{compact(count)} followers</span>}
                    </div>
                  </div>
                  {ch.kind === "photo" && (
                    <div className="chr-cap" aria-hidden={!isLive}>
                      <span>{ch.title}</span>
                      <span>{ch.sub}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="chr-sr" aria-live="polite">
        Now showing: {liveCh.title} {liveCh.sub}
      </p>
    </div>
  );
}
