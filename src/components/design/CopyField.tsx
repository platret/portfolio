"use client";
// Construct Design · copy-field. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=copy-field

/**
 * COPY FIELD
 *
 * A terminal command with a copy button. Click it: the two squares fold away
 * and a check draws itself in, a small "Copied" tag rises over the button,
 * and a highlight sweeps across the command like a text selection, so you
 * see exactly what went to the clipboard. After a moment it settles back.
 * Left alone, the button presses itself every few seconds to show the move
 * (nothing is written to the clipboard and it makes no sound); it stops the
 * moment a pointer or the keyboard arrives.
 *
 * If the browser refuses the clipboard (no permission, an insecure page), it
 * selects the command for you instead and the tag says "Press ⌘C".
 *
 * One file, React only. Paste it anywhere in a React 18+ project.
 *
 *   <CopyField command="npx create-next-app@latest my-app" onCopy={() => track("copied")} />
 *
 * Props
 *   command   the text that gets copied                    "npx create-next-app@latest my-app"
 *   prompt    the character before it (shown, not copied)  "$"
 *   tone      the accent colour                            "#17181a"
 *   label     what the button says to screen readers       "Copy command"
 *   onCopy    called after a successful copy
 *   sound     a soft two-step click when it copies          true
 *   autoplay  plays the copy by itself while idle            true
 *
 * Keyboard: Tab to the button, Enter or Space copies. The result is announced.
 * Reduced motion: the check and the tag appear without travelling or springing.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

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

/* -------------------------------------------------------------- self-play
   True while the block should demo itself: `on` is set, it is on screen,
   motion is allowed and nobody is using it. A pointer coming in, a touch or
   keyboard focus stops it at once; it returns `rest` ms after they leave.
   To drop the demo for good, pass autoplay={false} or delete this hook and
   the effect marked SELF-PLAY. */
function useSelfPlay(ref: RefObject<HTMLElement | null>, on: boolean, rest = 2500) {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) {
      setPlay(false);
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    let busy = false;
    let t = 0;
    const sync = () => setPlay(seen && !busy && !mq.matches);
    const stop = () => {
      clearTimeout(t);
      busy = true;
      sync();
    };
    const leave = () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if (el.matches(":hover") || el.contains(document.activeElement)) return;
        busy = false;
        sync();
      }, rest);
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    }, { threshold: 0.4 });
    io.observe(el);
    el.addEventListener("pointerenter", stop);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("focusin", stop);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusout", leave);
    mq.addEventListener("change", sync);
    return () => {
      clearTimeout(t);
      io.disconnect();
      el.removeEventListener("pointerenter", stop);
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("focusin", stop);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusout", leave);
      mq.removeEventListener("change", sync);
    };
  }, [ref, on, rest]);
  return play;
}

type Props = {
  command?: string;
  prompt?: string;
  tone?: string;
  label?: string;
  onCopy?: () => void;
  sound?: boolean;
  autoplay?: boolean;
};

type State = "idle" | "copied" | "manual";

export default function CopyField({
  command = "npx create-next-app@latest my-app",
  prompt = "$",
  tone = "#17181a",
  label = "Copy command",
  onCopy,
  sound = true,
  autoplay = true,
}: Props) {
  const blip = useBlip(sound);
  const root = useRef<HTMLDivElement>(null);
  const play = useSelfPlay(root, autoplay);
  const [pressed, setPressed] = useState(false);
  const [state, setState] = useState<State>("idle");
  // Bumped on every copy so the sweep replays even when you click twice fast.
  const [flash, setFlash] = useState(0);
  const [shortcut, setShortcut] = useState("⌘C");
  const code = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const copy = async () => {
    // press: a short click, before the clipboard answers
    blip({ f: 2600, noise: true, d: 0.018, g: 0.04 });
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(command);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // No clipboard: select the command so one keystroke finishes the job.
      const el = code.current;
      const sel = typeof window !== "undefined" ? window.getSelection() : null;
      if (el && sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      setShortcut(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘C" : "Ctrl+C");
    }
    if (ok) blip({ f: 1250, to: 1650, d: 0.045, g: 0.028, type: "triangle", at: 0.03 });
    setState(ok ? "copied" : "manual");
    setFlash((n) => n + 1);
    if (ok) onCopy?.();
    // Settle back so the demo can be played again. In your app you may keep
    // this (it is the usual behaviour) or lengthen it.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), ok ? 1800 : 2600);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  // SELF-PLAY: while idle, the button presses itself and the copied state
  // plays, silently and without touching the clipboard.
  useEffect(() => {
    if (!play) return;
    let t = 0;
    let dirty = false;
    const wait = (ms: number, fn: () => void) => {
      t = window.setTimeout(fn, ms);
    };
    const round = () => {
      dirty = true;
      setPressed(true);
      wait(150, () => {
        setPressed(false);
        setState("copied");
        setFlash((n) => n + 1);
        wait(1800, () => {
          setState("idle");
          wait(2600, round);
        });
      });
    };
    wait(1500, round);
    return () => {
      clearTimeout(t);
      if (dirty) {
        setPressed(false);
        setState("idle");
      }
    };
  }, [play]);

  const done = state !== "idle";
  const tag = state === "manual" ? `Press ${shortcut}` : "Copied";

  return (
    <>
      <style>{css}</style>
      <div
        ref={root}
        className="cpf"
        data-state={state}
        style={{ "--tone": tone, animationName: flash ? (flash % 2 ? "cpf-thunk-a" : "cpf-thunk-b") : undefined } as CSSProperties}
      >
        <span className="cpf-prompt" aria-hidden>
          {prompt}
        </span>
        <span className="cpf-cmd">
          {flash > 0 && <span key={flash} className="cpf-sweep" aria-hidden />}
          <code ref={code} className="cpf-code">
            <Command text={command} />
          </code>
        </span>
        <span className="cpf-btnwrap">
          {flash > 0 && (
            <span className="cpf-tag" aria-hidden data-show={done}>
              {tag}
            </span>
          )}
          <button type="button" className="cpf-btn" data-pressed={pressed} onClick={copy} aria-label={label}>
            <svg className="cpf-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <g className="cpf-copy">
                <path className="cpf-back" d="M15.5 8V6.5A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5H8" />
                <rect className="cpf-front" x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" pathLength={1} />
              </g>
              <path className="cpf-check" d="M5.5 12.5l4.2 4.2L18.5 7.8" pathLength={1} strokeWidth="2.4" />
            </svg>
          </button>
        </span>
        <span className="cpf-sr" role="status" aria-live="polite">
          {state === "copied" ? "Copied to clipboard" : state === "manual" ? `Command selected. Press ${shortcut} to copy.` : ""}
        </span>
      </div>
    </>
  );
}

/** Tints the runner ("npx", "npm i") quieter than what it runs. */
function Command({ text }: { text: string }) {
  const m = /^((?:npx|bunx|pnpm dlx|yarn dlx)\s+|\S+\s+(?:(?:install|add|i|-D|--save-dev)\s+)+)(.*)$/.exec(text);
  if (!m) return <>{text}</>;
  return (
    <>
      <span className="cpf-dim">{m[1]}</span>
      {m[2]}
    </>
  );
}

const css = `
.cpf {
  --ink: #17181a;
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 54px;
  padding: 0 7px 0 18px;
  border-radius: 15px;
  background: #fff;
  color: var(--ink);
  font-family: inherit;
  box-shadow:
    inset 0 0 0 1px rgba(0, 0, 0, 0.07),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 10px 24px -16px rgba(0, 0, 0, 0.18);
  transition: box-shadow 500ms ease;
  /* the whole field takes the hit when it copies, and springs back */
  animation-duration: 520ms;
  animation-timing-function: cubic-bezier(.3, 1.6, .5, 1);
}
@keyframes cpf-thunk-a { 0% { transform: scale(1); } 22% { transform: scale(.972); } 100% { transform: scale(1); } }
@keyframes cpf-thunk-b { 0% { transform: scale(1); } 22% { transform: scale(.972); } 100% { transform: scale(1); } }
.cpf[data-state="copied"] {
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--tone) 18%, transparent),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 10px 24px -16px rgba(0, 0, 0, 0.18);
  transition-duration: 140ms;
}
.cpf-prompt {
  font: 400 14px/1 ui-monospace, "SF Mono", Menlo, monospace;
  color: #a3a29f;
  margin-right: 10px;
  user-select: none;
  -webkit-user-select: none;
}
.cpf-cmd { position: relative; display: inline-flex; margin-right: 14px; }
.cpf-code {
  position: relative;
  font: 500 14px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
  letter-spacing: -0.01em;
  white-space: nowrap;
  color: var(--ink);
}
.cpf-dim { color: #8a8987; }
.cpf-code::selection, .cpf-code *::selection { background: color-mix(in srgb, var(--tone) 22%, transparent); }

/* The sweep: a selection-coloured band that wipes in left to right, then fades. */
.cpf-sweep {
  position: absolute;
  inset: -1px -4px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--tone) 10%, transparent);
  clip-path: inset(0 100% 0 0 round 5px);
  animation: cpf-sweep 900ms cubic-bezier(.3, .7, .2, 1) forwards;
  pointer-events: none;
}
@keyframes cpf-sweep {
  0%   { clip-path: inset(0 100% 0 0 round 5px); opacity: 1; }
  32%  { clip-path: inset(0 0 0 0 round 5px); opacity: 1; }
  60%  { clip-path: inset(0 0 0 0 round 5px); opacity: 1; }
  100% { clip-path: inset(0 0 0 0 round 5px); opacity: 0; }
}

.cpf-btnwrap { position: relative; display: inline-grid; }
.cpf-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: #f1f1f1;
  color: #5d5c5a;
  cursor: pointer;
  box-shadow: none;
  transition: background-color 220ms ease, color 220ms ease, transform 300ms cubic-bezier(.3, 1.5, .5, 1), box-shadow 220ms ease;
  -webkit-tap-highlight-color: transparent;
}
.cpf-btn:hover { background: #e8e8e8; color: var(--ink); }
.cpf-btn:active, .cpf-btn[data-pressed="true"] { transform: scale(0.9); transition-duration: 90ms; }
.cpf-btn[data-pressed="true"] { background: #e8e8e8; color: var(--ink); }
.cpf-btn:focus-visible { outline: 2px solid var(--tone); outline-offset: 2px; }
.cpf[data-state="copied"] .cpf-btn {
  background: var(--tone);
  color: #fff;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 10px -6px color-mix(in srgb, var(--tone) 70%, transparent);
}

/* The icon: the front square un-draws, the back one tucks away, the check draws in. */
.cpf-icon { display: block; overflow: visible; }
.cpf-copy {
  transform-origin: 12px 12px;
  transition: transform 380ms cubic-bezier(.3, 1.4, .5, 1), opacity 220ms ease;
}
.cpf-front {
  stroke-dasharray: 1 2;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 260ms cubic-bezier(.5, 0, .2, 1);
}
.cpf-back { transition: opacity 200ms ease; }
.cpf-check {
  stroke-dasharray: 1 2;
  stroke-dashoffset: 1;
  opacity: 0;
  transition: stroke-dashoffset 120ms ease-in, opacity 120ms ease-in;
}
.cpf[data-state="copied"] .cpf-copy { transform: scale(0.7) rotate(-8deg); opacity: 0; transition-duration: 260ms, 180ms; }
.cpf[data-state="copied"] .cpf-front { stroke-dashoffset: -1; }
.cpf[data-state="copied"] .cpf-back { opacity: 0; }
.cpf[data-state="copied"] .cpf-check {
  stroke-dashoffset: 0;
  opacity: 1;
  transition: stroke-dashoffset 340ms 90ms cubic-bezier(.6, 0, .2, 1), opacity 60ms 90ms linear;
}

/* The tag rises out of the button with a little overshoot, and leaves
   faster, drifting on upwards. (It only exists after the first copy, so the
   page never plays the exit on load.) */
.cpf-tag {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  padding: 6px 9px;
  border-radius: 8px;
  background: var(--ink);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.005em;
  white-space: nowrap;
  pointer-events: none;
  transform-origin: 50% 100%;
  box-shadow: 0 6px 14px -8px rgba(0, 0, 0, 0.4);
}
.cpf-tag::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 100%;
  width: 8px;
  height: 8px;
  background: inherit;
  border-radius: 0 0 2px 0;
  transform: translate(-50%, -5px) rotate(45deg);
}
.cpf-tag[data-show="true"] { animation: cpf-in 520ms 40ms cubic-bezier(.2, .8, .3, 1) both; }
.cpf-tag[data-show="false"] { animation: cpf-out 180ms ease-in forwards; }
@keyframes cpf-in {
  0%   { opacity: 0; transform: translate(-50%, 12px) scale(0.6); }
  45%  { opacity: 1; transform: translate(-50%, -4px) scale(1.07); }
  72%  { opacity: 1; transform: translate(-50%, 1px) scale(0.985); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
@keyframes cpf-out {
  from { opacity: 1; transform: translate(-50%, 0) scale(1); }
  to   { opacity: 0; transform: translate(-50%, -6px) scale(0.97); }
}

.cpf-sr {
  position: absolute;
  width: 1px; height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes cpf-glow { from { opacity: 1; } to { opacity: 0; } }
@keyframes cpf-fade { from { opacity: 0; transform: translate(-50%, 0); } to { opacity: 1; transform: translate(-50%, 0); } }

@media (prefers-reduced-motion: reduce) {
  .cpf { animation: none !important; }
  .cpf-sweep { clip-path: none; animation: cpf-glow 900ms ease forwards; }
  .cpf-copy, .cpf-front, .cpf-check, .cpf-btn { transition-duration: 1ms !important; transition-delay: 0ms !important; }
  .cpf-tag[data-show="true"] { animation: cpf-fade 120ms ease both; }
  .cpf-tag[data-show="false"] { animation: cpf-fade 120ms ease reverse forwards; }
  .cpf[data-state="copied"] .cpf-copy { transform: none; }
}
`;
