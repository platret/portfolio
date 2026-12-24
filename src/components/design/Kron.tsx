"use client";
// Construct Design · kron. Its motion is tuned by hand: leave the physics. https://www.tobiadonadon.com/projects/construct/design?block=kron

/**
 * KRON · website hero
 *
 * The first screen of an independent designer's site: Ida Kron, identity and
 * motion direction. A flat vivid orange page, a tiny nav (her name left, three
 * links right) and four rows of black, tight grotesk capitals set edge to
 * edge: the name pushed to both edges, IDENTITY on the left, an ampersand far
 * left with MOTION on the right, DIRECTION on the right.
 *
 * The signature: a chrome six-petal form floats over the type, and it is a
 * real 3D object. It is raymarched in a fragment shader (raw WebGL, no
 * library): six creased, slightly pitched petals in mirror chrome. It tumbles
 * about an axis that keeps changing, travels a loop that settles into the
 * gaps between the words and crosses over them, and keeps changing its height
 * above the page. The chrome reflects a studio above it and, on every surface
 * that faces down, the page itself: the orange and the real black letters
 * (the headline is drawn into a texture at the measured positions). Its
 * shadow is cast in the same shader: tight, dark and near when it dips close
 * to the words, wide, soft and further down-right when it lifts.
 *
 * The words play with it: each letter is on a spring, and when the form dips
 * close the letters beside it slide along their row and lean out of its way,
 * then swing back as it lifts.
 *
 * The pointer takes the form over (it follows the hand, low over the page);
 * a press spins it. Left alone it flies its own loop from the first frame.
 *
 * One file, React only. The typeface (Inter Tight) is loaded by src/index.css.
 * The type is fitted to the box in JS once the font is in.
 *
 *   <Kron />
 *   <Kron rows={["Noa Berg", "Type", "& Sound", "Direction"]} ground="#1f4bff" pace={1.3} />
 *
 * Props
 *   name       the name in the nav                            "Ida Kron"
 *   rows       the four rows of the headline. Rows 1 and 3
 *              spread their words to both edges, row 2 sits
 *              left, row 4 right                              ["Ida Kron", "Identity", "& Motion", "Direction"]
 *   links      the nav                                        ["Work", "Studio", "Contact"]
 *   note       the small paragraph (what she does, when)      "Identity systems and title sequences…"
 *   ground     the page                                       "#ff5a0a"
 *   ink        the type                                       "#0b0b0b"
 *   pace       how fast the form flies and tumbles, 1 = normal  1
 *   play       how far the letters move out of its way, 0–1.5   1
 *   autoplay   the form flies by itself                        true
 *   onContact  called when the last nav link is pressed
 *
 * Fills its container's width; height is var(--design-h, 100svh), never under
 * 640px. On a phone the type is fitted to the width and stands at the foot,
 * the note moves up under the nav and the form flies the same loop, smaller.
 * Keyboard: the nav items are real buttons. Nothing else needs a key.
 * Everything pauses off screen and in a hidden tab.
 * Reduced motion: one finished frame (the form at rest over the type, its
 * shadow under it, the letters in place).
 * Without WebGL the page is the type alone, which is still a finished page.
 */

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";

type Props = {
  name?: string;
  rows?: [string, string, string, string];
  links?: string[];
  note?: string;
  ground?: string;
  ink?: string;
  pace?: number;
  play?: number;
  autoplay?: boolean;
  onContact?: () => void;
  /** what the headline is read out as (default: the rows joined) */
  label?: string;
};

const TRACK = -0.045; // em
const LEAD = 0.8; // em, one row
const FACE = '"Inter Tight", "Inter Tight Fallback", "Helvetica Neue", Helvetica, Arial, sans-serif';

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 uRes,uC;uniform float uR,uR0,uH;uniform mat3 uM;uniform sampler2D uPage;uniform vec2 uP;uniform vec3 uSh;
const float SEC=1.04719755,B=.51,CX=.49,RR=1.2373,DD=1.1273,E=.062,FL=1.06,SAFE=.8;
const vec3 LD=vec3(-.2683,-.3578,.8944);
float ves(vec2 p){p=abs(p);return ((p.y-B)*DD>p.x*B)?length(p-vec2(0.,B)):length(p-vec2(-DD,0.))-RR;}
float petal(vec3 p){
  vec2 vz=vec2(uP.x*p.y+uP.y*p.z,uP.x*p.z-uP.y*p.y);
  float u=p.x-CX,k=1.-u*u/(B*B);
  float v=sqrt(vz.x*vz.x+.0006)-E*sqrt(clamp(k,0.,1.));
  return ves(vec2(length(vec2(v,vz.y*FL)),u));
}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float map(vec3 pw){
  vec3 p=uM*pw;
  float id=floor(atan(p.y,p.x)/SEC+.5);
  float c=cos(id*SEC),s=sin(id*SEC);
  vec3 q=vec3(c*p.x+s*p.y,c*p.y-s*p.x,p.z);
  vec3 qa=vec3(.5*q.x+.8660254*q.y,.5*q.y-.8660254*q.x,q.z);
  vec3 qb=vec3(.5*q.x-.8660254*q.y,.5*q.y+.8660254*q.x,q.z);
  return smin(smin(petal(q),min(petal(qa),petal(qb)),.045),length(p*vec3(1.,1.,1.3))-.13,.13)*SAFE;
}
vec3 nrm(vec3 p){vec2 e=vec2(1.,-1.)*.0018;return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
vec3 page(vec2 pt){
  vec2 uv=(uC+pt*uR0)/uRes;
  vec3 c=texture2D(uPage,clamp(uv,0.,1.)).rgb;
  float o=max(max(-uv.x,uv.x-1.),max(-uv.y,uv.y-1.));
  return c*(1.-.5*smoothstep(0.,.7,o));
}
vec3 env(vec3 r,vec3 p){
  float e=r.z;
  vec3 dark=vec3(.035,.028,.024);
  vec3 sky=mix(vec3(.52,.53,.57),vec3(.97,.975,.99),smoothstep(.08,.9,e));
  sky+=vec3(.55)*smoothstep(.70,.86,dot(r,vec3(-.5498,-.6198,.5598)));
  sky*=1.-.94*smoothstep(.865,.915,dot(r,vec3(.7836,.1206,.6094)));
  sky*=1.-.9*smoothstep(.935,.965,dot(r,vec3(-.2504,.7512,.6109)));
  sky*=1.-.9*(1.-smoothstep(.022,.055,abs(dot(r,vec3(.3496,.8790,-.3246))+.16)));
  sky*=1.-.85*(1.-smoothstep(.03,.07,abs(dot(r,vec3(-.86,.31,.40))-.30)))*smoothstep(.1,.3,e);
  sky=mix(dark,sky,smoothstep(.015,.17,e));
  float t=(-uH-p.z)/min(r.z,-.02);
  vec2 pt=p.xy+r.xy*t;
  vec3 pg=page(pt)*mix(.42,.96,smoothstep(.35,1.5,length(pt-vec2(.1,.13)*uH)));
  pg=mix(dark,pg,smoothstep(-.015,-.16,e));
  return e>0.?sky:pg;
}
void main(){
  vec2 pix=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 q=(pix-uC)/uR,q0=(pix-uC)/uR0;
  vec4 obj=vec4(0.);
  if(dot(q,q)<1.21){
    vec3 ro=vec3(0.,0.,5.),rd=normalize(vec3(q,-5.));
    float b=dot(ro,rd),h=b*b-(25.-1.21);
    if(h>0.){
      h=sqrt(h);float t=-b-h,t1=-b+h,md=1e3,mt=t;bool hit=false;
      for(int i=0;i<120;i++){float d=map(ro+rd*t);if(d<md){md=d;mt=t;}if(d<.0012){hit=true;break;}t+=max(d,.0024);if(t>t1)break;}
      float cov=hit?1.:1.-smoothstep(0.,1.7/uR,md);
      if(cov>0.){
        if(!hit)t=mt;
        vec3 p=ro+rd*t;p.z-=0.;
        vec3 pc=vec3(p.xy*(uR/uR0),p.z);
        vec3 n=nrm(p),r=reflect(rd,n);
        vec3 col=env(r,pc);
        float ao=clamp(map(p+n*.09)/(.09*SAFE),0.,1.);
        col*=mix(.42,1.,ao);
        col=mix(col,vec3(1.),.07*pow(1.-max(dot(n,-rd),0.),4.));
        col*=vec3(.965,.972,.985);
        obj=vec4(col,1.)*cov;
      }
    }
  }
  float sh=0.;
  if(obj.a<.999){
    vec3 pp=vec3(q0,-uH);
    float bb=dot(pp,LD),hh=bb*bb-(dot(pp,pp)-2.4);
    if(hh>0.){
      hh=sqrt(hh);float t=max(-bb-hh,.02),t1=-bb+hh,res=1.;
      for(int i=0;i<28;i++){float d=map(pp+LD*t);res=min(res,uSh.x*d/t);if(res<0.||t>t1)break;t+=clamp(d,.025,.22);}
      sh=(1.-smoothstep(0.,1.,max(res,0.)))*uSh.y;
      sh+=uSh.z*exp(-max(map(pp),0.)*3.2/SAFE);
    }
  }
  float sa=clamp(sh,0.,.86)*(1.-obj.a);
  gl_FragColor=vec4(obj.rgb+vec3(.16,.028,0.)*sa,obj.a+sa);
}`;

const css = `
.krn-root{container-type:inline-size;width:100%;height:var(--design-h,100svh);min-height:640px;position:relative;overflow:hidden;isolation:isolate;background:var(--krn-g);color:var(--krn-ink);font-family:${FACE};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.krn-nav{position:absolute;inset:0 0 auto 0;display:flex;justify-content:space-between;align-items:baseline;padding:1.15cqi 1.6cqi 0;font-size:max(13px,1.14cqi);font-weight:600;letter-spacing:-.012em;z-index:1}
.krn-name{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.krn-links{display:flex;gap:3.6cqi}
.krn-links button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;position:relative}
.krn-links button::after{content:"";position:absolute;left:0;right:0;bottom:-.18em;height:.09em;background:currentColor;transform:scaleX(0);transform-origin:0 50%;transition:transform .28s cubic-bezier(.2,.8,.2,1)}
.krn-links button:hover::after{transform:scaleX(1)}
.krn-root button:focus-visible{outline:2px solid var(--krn-ink);outline-offset:4px;border-radius:2px}
.krn-head{position:absolute;left:1.5cqi;right:1.5cqi;bottom:1.05cqi;margin:0;font-size:var(--krn-f,15.2cqi);font-weight:700;line-height:${LEAD};letter-spacing:${TRACK}em;display:flex;flex-direction:column;z-index:1;user-select:none;-webkit-user-select:none}
.krn-row{display:flex;height:${LEAD}em;white-space:nowrap;justify-content:flex-start}
.krn-row[data-a="spread"]{justify-content:space-between}
.krn-row[data-a="right"]{justify-content:flex-end}
.krn-w{display:block;white-space:nowrap;margin-left:-.055em}
.krn-row[data-a="right"] .krn-w,.krn-row[data-a="spread"] .krn-w:last-child{margin-right:-.012em;margin-left:0}
.krn-l{display:inline-block;will-change:transform;transform-origin:50% 95%}
.krn-bl{display:inline-block;width:0;height:0;vertical-align:baseline}
.krn-note{position:absolute;left:1.6cqi;bottom:1.5cqi;width:15.5cqi;margin:0;font-size:max(12px,1.02cqi);font-weight:500;line-height:1.24;letter-spacing:-.008em;z-index:1;text-wrap:balance}
.krn-gl{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;opacity:0;transition:opacity .35s ease}
.krn-root[data-gl="1"] .krn-gl{opacity:1}
@container (max-width:640px){
  .krn-nav{padding:16px 16px 0;font-size:14px}
  .krn-links{gap:18px}
  .krn-head{left:14px;right:14px;bottom:18px}
  .krn-note{left:16px;top:64px;bottom:auto;width:62cqi;font-size:14px;line-height:1.28}
}
@media (prefers-reduced-motion:reduce){.krn-gl{transition:none}.krn-links button::after{transition:none}}
`;

export default function Kron({
  name = "Ida Kron",
  rows = ["Ida Kron", "Identity", "& Motion", "Direction"],
  links = ["Work", "Studio", "Contact"],
  note = "Identity systems and title sequences for museums, labels and festivals. Booking from March 2027.",
  ground = "#ff5a0a",
  ink = "#0b0b0b",
  pace = 1,
  play = 1,
  autoplay = true,
  onContact,
  label,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ pace, play, autoplay });
  live.current = { pace, play, autoplay };
  const key = rows.join("|");
  /* a new amount of play is shown at once: the form dips low over the words for a moment, so the letters move by it */
  const show = useRef(() => {});
  const shownPlay = useRef(play);
  useEffect(() => {
    if (shownPlay.current === play) return;
    shownPlay.current = play;
    show.current();
  }, [play]);

  // Before the first paint, so the letters are painted once, at the size that fits. The chrome form follows right after it.
  useLayoutEffect(() => {
    const el = root.current, cv = canvas.current;
    if (!el || !cv) return;
    const head = el.querySelector<HTMLElement>(".krn-head")!;
    const nav = el.querySelector<HTMLElement>(".krn-nav")!;
    const rowEls = Array.from(el.querySelectorAll<HTMLElement>(".krn-row"));
    const noteEl = el.querySelector<HTMLElement>(".krn-note");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dead = false;

    type Letter = { el: HTMLElement; ch: string; row: number; x: number; y: number; left: number; base: number; ox: number; oy: number; or: number; vx: number; vy: number; vr: number; shown: boolean };
    const letters: Letter[] = [];
    rowEls.forEach((r, ri) => r.querySelectorAll<HTMLElement>(".krn-l").forEach((l) => letters.push({ el: l, ch: l.textContent || "", row: ri, x: 0, y: 0, left: 0, base: 0, ox: 0, oy: 0, or: 0, vx: 0, vy: 0, vr: 0, shown: false })));

    /* ---- fit the type to the box, kern the pairs, measure where everything rests ---- */
    const meas = document.createElement("canvas").getContext("2d");
    const tex = document.createElement("canvas");
    let W = 0, H = 0, F = 0, R0 = 100, texDirty = false;
    let anchors: { x: number; y: number; h: number }[] = [];
    const fit = () => {
      W = el.clientWidth; H = el.clientHeight;
      if (!W || !H) return;
      const cs = getComputedStyle(head);
      const availW = head.clientWidth, padB = parseFloat(cs.bottom) || 0;
      const availH = H - nav.offsetHeight - padB - Math.max(6, W * 0.006);
      let widest = 1;
      if (meas) {
        meas.font = `700 100px ${FACE}`;
        const adv = (s: string) => meas.measureText(s).width;
        rowEls.forEach((r) => {
          let rowW = 0;
          const words = Array.from(r.querySelectorAll<HTMLElement>(".krn-w"));
          words.forEach((w) => {
            const ls = Array.from(w.querySelectorAll<HTMLElement>(".krn-l"));
            ls.forEach((l, i) => {
              const a = l.textContent || "";
              let k = 0;
              if (i > 0) { const b = ls[i - 1].textContent || ""; k = (adv(b + a) - adv(b) - adv(a)) / 100; }
              l.style.marginLeft = Math.abs(k) > 0.001 ? `${k.toFixed(4)}em` : "";
              rowW += adv(a) + (k + TRACK) * 100;
            });
          });
          rowW += (words.length - 1) * 42;
          widest = Math.max(widest, rowW);
        });
      }
      F = Math.max(24, Math.min((availW * 100) / widest, availH / (LEAD * rowEls.length)));
      F = Math.round(F * 100) / 100;
      head.style.setProperty("--krn-f", `${F}px`);
      // rest positions (offset*, so the springs' transforms do not disturb them)
      const hx = head.offsetLeft, hy = head.offsetTop;
      const rowBox = rowEls.map((r) => ({ top: hy + r.offsetTop, h: r.offsetHeight, base: hy + (r.querySelector<HTMLElement>(".krn-bl")?.offsetTop ?? r.offsetTop + r.offsetHeight * 0.95) }));
      letters.forEach((l) => {
        l.left = hx + l.el.offsetLeft; l.base = rowBox[l.row].base;
        l.x = l.left + l.el.offsetWidth / 2; l.y = rowBox[l.row].top + rowBox[l.row].h / 2;
      });
      const wordBox = rowEls.map((r) => Array.from(r.querySelectorAll<HTMLElement>(".krn-w")).map((w) => ({ l: hx + w.offsetLeft, r: hx + w.offsetLeft + w.offsetWidth })));
      const L = hx, Rt = hx + head.clientWidth, cy = (i: number) => rowBox[Math.min(i, rowBox.length - 1)].top + rowBox[Math.min(i, rowBox.length - 1)].h / 2;
      const rh = rowBox[0].h;
      const gap = (i: number) => { const w = wordBox[i] || []; return w.length > 1 ? (w[0].r + w[w.length - 1].l) / 2 : (L + Rt) / 2; };
      const w1 = wordBox[1]?.[0], w3 = wordBox[3]?.[0], w0b = wordBox[0]?.[wordBox[0].length - 1];
      R0 = Math.max(40, Math.min(F * 0.95, W * 0.2));
      // the loop: down into a gap (low), over the letters (high), into the next gap
      anchors = [
        { x: gap(0), y: cy(0) + rh * 0.08, h: 0.86 },
        { x: w0b ? w0b.l + (w0b.r - w0b.l) * 0.42 : Rt - W * 0.2, y: cy(0) + rh * 0.56, h: 2.05 },
        { x: w1 ? Math.min(Rt - R0 * 0.8, w1.r + (Rt - w1.r) * 0.52) : Rt - W * 0.2, y: cy(1) + rh * 0.1, h: 0.9 },
        { x: L + (Rt - L) * 0.55, y: cy(1) + rh * 0.55, h: 2.3 },
        { x: gap(2), y: cy(2) + rh * 0.02, h: 0.86 },
        { x: w3 ? Math.max(L + R0 * 0.95, (L + w3.l) / 2 + R0 * 0.25) : L + W * 0.14, y: cy(3) - rh * 0.5, h: 1.2 },
        { x: L + (Rt - L) * 0.3, y: cy(1) + rh * 0.38, h: 2.45 },
      ];
      anchors.forEach((a) => { a.x = Math.max(R0 * 0.92, Math.min(W - R0 * 0.92, a.x)); a.y = Math.max(R0 * 1.02, Math.min(H - R0 * 0.9, a.y)); });
      // the note lives in the gap left of the last row; when the type takes that, in the gap right of row 2
      if (noteEl) {
        noteEl.style.cssText = "";
        // until Inter Tight is here the last row is set in Arial, which leaves 0.86 of the gap: the note goes where it will stay
        const early = !(document.fonts?.check('700 100px "Inter Tight"') ?? true);
        const tight = w3 ? w3.l - L < Math.max(190, W * 0.17) * (early ? 0.86 : 1) : true;
        if (W > 640 && tight) {
          const g = w1 ? Rt - w1.r : 0;
          if (g > Math.max(200, F * 0.9)) noteEl.style.cssText = `left:${Math.round(w1!.r + F * 0.16)}px;top:${Math.round(rowBox[1].top + F * 0.085)}px;bottom:auto;width:${Math.round(Math.min(g - F * 0.3, W * 0.17))}px`;
          else if (hy - nav.offsetHeight > 150) noteEl.style.cssText = `left:${Math.round(W * 0.016)}px;top:${Math.round(nav.offsetHeight + 34)}px;bottom:auto;width:${Math.round(Math.max(230, W * 0.3))}px`;
          else noteEl.style.cssText = "visibility:hidden";
        }
      }
      // the page as the chrome sees it: the ground and the real letters
      const ts = Math.min(1, 1100 / W);
      tex.width = Math.max(2, Math.round(W * ts)); tex.height = Math.max(2, Math.round(H * ts));
      const c = tex.getContext("2d");
      if (c) {
        c.fillStyle = ground; c.fillRect(0, 0, tex.width, tex.height);
        c.fillStyle = ink; c.font = `700 ${F * ts}px ${FACE}`; c.textBaseline = "alphabetic";
        letters.forEach((l) => c.fillText(l.ch, l.left * ts, l.base * ts));
        texDirty = true;
      }
    };

    /* ---- the chrome form ---- */
    let gl: WebGLRenderingContext | null = null;
    const U: Record<string, WebGLUniformLocation | null> = {};
    let dpr = 1;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, (window.matchMedia?.("(pointer: coarse)").matches ? 1 : 1.5));
      const w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(H * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    };
    const start = () => {
      const g = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!g) return;
      const sh = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); return s; };
      const pr = g.createProgram()!;
      g.attachShader(pr, sh(g.VERTEX_SHADER, VERT)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(pr);
      if (!g.getProgramParameter(pr, g.LINK_STATUS)) return;
      g.useProgram(pr);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
      const loc = g.getAttribLocation(pr, "p");
      g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      ["uRes", "uC", "uR", "uR0", "uH", "uM", "uPage", "uP", "uSh"].forEach((n) => { U[n] = g.getUniformLocation(pr, n); });
      g.uniform1i(U.uPage, 0);
      g.uniform2f(U.uP, Math.cos(0.24), Math.sin(0.24));
      g.disable(g.BLEND);
      gl = g; texDirty = true;
      el.setAttribute("data-gl", "1");
    };

    /* ---- where it is, how it is turned ---- */
    const pos = { x: 0, y: 0, h: 1.4, set: false };
    const rot = [1, 0, 0, 0, 1, 0, 0, 0, 1]; // object → world, row by row
    let spin = 0.4;
    const ptr = { x: 0, y: 0, t: -1e9, kick: 0 };
    let T = 0, dipUntil = 0;
    show.current = () => { dipUntil = performance.now() + 1900; kick(); };
    const LOOP = 10.4, FLIP = 4.6;
    const along = (s: number) => {
      const n = anchors.length, f = (((s % 1) + 1) % 1) * n, i = Math.floor(f), t = f - i;
      const p0 = anchors[(i - 1 + n) % n], p1 = anchors[i % n], p2 = anchors[(i + 1) % n], p3 = anchors[(i + 2) % n];
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), h: Math.max(0.8, cr(p0.h, p1.h, p2.h, p3.h)) };
    };
    const step = (dt: number, now: number) => {
      const s = dt / 1000, pc = live.current.pace;
      T += s * pc;
      // the turn: the form leans 9°–42° towards you (so its faces keep the studio in them), the lean walks round, it spins on its own axis,
      // and every few seconds it flips right over (the one moment it is seen edge on)
      ptr.kick *= Math.exp(-s * 1.6);
      spin += (1.9 + ptr.kick) * s * pc;
      const fl = T / FLIP, fi = Math.floor(fl), ff = Math.min(1, (fl - fi) / (0.95 / FLIP)), fe = ff * ff * ff * (ff * (ff * 6 - 15) + 10);
      const th = 0.45 + 0.29 * Math.sin(T * 1.7 + 0.4) + Math.PI * (fi + fe);
      const ph = 0.5 + T * 0.8 + 0.6 * Math.sin(T * 0.5);
      const ct = Math.cos(th), st = Math.sin(th), cf = Math.cos(ph), sf = Math.sin(ph), cs = Math.cos(spin), ss = Math.sin(spin);
      rot[0] = cf * cs - sf * ct * ss; rot[1] = -cf * ss - sf * ct * cs; rot[2] = sf * st;
      rot[3] = sf * cs + cf * ct * ss; rot[4] = -sf * ss + cf * ct * cs; rot[5] = -cf * st;
      rot[6] = st * ss; rot[7] = st * cs; rot[8] = ct;
      // the place: its own loop, or the hand
      const hand = now - ptr.t < 2200;
      const goal = hand ? { x: ptr.x, y: ptr.y, h: 1.05 } : along(T / LOOP + 0.02);
      if (!hand && now < dipUntil) goal.h = Math.min(goal.h, 0.9);
      if (!pos.set) { pos.x = goal.x; pos.y = goal.y; pos.h = goal.h; pos.set = true; }
      const rr = R0 * (1 + 0.1 * (goal.h - 1)) * 1.02; // never cut by the page's edge
      if (W > rr * 2.2 && H > rr * 2.2) { goal.x = Math.max(rr, Math.min(W - rr, goal.x)); goal.y = Math.max(rr, Math.min(H - rr, goal.y)); }
      const k = 1 - Math.exp(-s / (hand ? 0.16 : 0.09));
      pos.x += (goal.x - pos.x) * k; pos.y += (goal.y - pos.y) * k; pos.h += (goal.h - pos.h) * k;
    };

    /* ---- the letters make room ---- */
    const push = (dt: number, still: boolean) => {
      const s = Math.min(0.034, dt / 1000), amt = live.current.play;
      const close = Math.pow(Math.max(0, Math.min(1, (2.5 - pos.h) / 1.6)), 1.2);
      const reach = R0 * 2.05;
      for (const l of letters) {
        let tx = 0, ty = 0, tr = 0;
        if (!still && amt > 0) {
          const dx = l.x - pos.x, dy = l.y - pos.y, d = Math.hypot(dx, dy) + 0.001;
          const f = Math.pow(Math.max(0, 1 - d / reach), 1.5) * close * amt;
          if (f > 0) { const side = dx / d; tx = side * f * F * 0.07; ty = (dy / d) * f * F * 0.03; tr = -side * f * 17; }
        }
        l.vx += (170 * (tx - l.ox) - 15 * l.vx) * s; l.vy += (170 * (ty - l.oy) - 15 * l.vy) * s; l.vr += (170 * (tr - l.or) - 15 * l.vr) * s;
        l.ox += l.vx * s; l.oy += l.vy * s; l.or += l.vr * s;
        const on = Math.abs(l.ox) > 0.05 || Math.abs(l.oy) > 0.05 || Math.abs(l.or) > 0.02;
        if (on) { l.el.style.transform = `translate(${l.ox.toFixed(2)}px,${l.oy.toFixed(2)}px) skewX(${l.or.toFixed(2)}deg)`; l.shown = true; }
        else if (l.shown) { l.el.style.transform = ""; l.shown = false; }
      }
    };

    const draw = () => {
      const g = gl;
      if (!g || !W) return;
      if (texDirty && tex.width > 1) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, tex); texDirty = false; }
      const cw = cv.width, ch = cv.height;
      const r0 = R0 * dpr, r = r0 * (1 + 0.1 * (pos.h - 1)), cx = pos.x * dpr, cyy = pos.y * dpr;
      g.viewport(0, 0, cw, ch);
      g.disable(g.SCISSOR_TEST);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      // only the pixels the form and its shadow can reach
      const sx = cx + pos.h * 0.3 * r0, sy = cyy + pos.h * 0.4 * r0, sr = 1.78 * r0, or = 1.12 * r;
      const x0 = Math.max(0, Math.floor(Math.min(cx - or, sx - sr))), x1 = Math.min(cw, Math.ceil(Math.max(cx + or, sx + sr)));
      const y0 = Math.max(0, Math.floor(Math.min(cyy - or, sy - sr))), y1 = Math.min(ch, Math.ceil(Math.max(cyy + or, sy + sr)));
      if (x1 <= x0 || y1 <= y0) return;
      g.enable(g.SCISSOR_TEST); g.scissor(x0, ch - y1, x1 - x0, y1 - y0);
      // handed over row by row, which GL reads as the transpose: world → object
      g.uniformMatrix3fv(U.uM, false, rot);
      g.uniform2f(U.uRes, cw, ch); g.uniform2f(U.uC, cx, cyy);
      g.uniform1f(U.uR, r); g.uniform1f(U.uR0, r0); g.uniform1f(U.uH, pos.h);
      const lift = Math.max(0, Math.min(1, (pos.h - 0.8) / 1.7));
      g.uniform3f(U.uSh, 11 - 6.5 * lift, 0.7 - 0.3 * lift, 0.3 * (1 - lift) * (1 - lift));
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    };

    /* ---- the clock ---- */
    let raf = 0, last = 0, seen = true;
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(50, now - last) : 16; last = now;
      if (live.current.autoplay || now - ptr.t < 2200 || now < dipUntil) step(dt, now);
      push(dt, false);
      draw();
      kick();
    };
    const still = () => { T = 3.3; pos.set = false; step(0, 0); push(0, true); letters.forEach((l) => { l.ox = l.oy = l.or = l.vx = l.vy = l.vr = 0; l.el.style.transform = ""; }); draw(); };
    const kick = () => {
      if (dead) return;
      if (reduced.matches) { still(); return; }
      if (!raf && seen && !document.hidden) raf = requestAnimationFrame(tick);
      if ((!seen || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!seen || document.hidden) last = 0;
    };
    const relay = () => { fit(); size(); pos.set = pos.set && W > 0; if (reduced.matches) still(); };

    fit(); size();
    let later = 0;
    const painted = requestAnimationFrame(() => { later = window.setTimeout(() => { start(); kick(); }); });
    document.fonts?.load(`700 100px "Inter Tight"`).then(() => { if (!dead) { relay(); kick(); } }).catch(() => {});
    document.fonts?.ready.then(() => { if (!dead) { relay(); kick(); } }).catch(() => {});

    let rz = 0;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (!dead) { relay(); kick(); } }); }) : null;
    ro?.observe(el);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); });
    io.observe(el);
    const onVis = () => kick();
    document.addEventListener("visibilitychange", onVis);
    reduced.addEventListener?.("change", onVis);
    const onMove = (e: PointerEvent) => { if (e.pointerType === "touch") return; const b = el.getBoundingClientRect(); const sc = b.width / (el.offsetWidth || 1) || 1; ptr.x = (e.clientX - b.left) / sc; ptr.y = (e.clientY - b.top) / sc; ptr.t = performance.now(); };
    const onLeave = () => { ptr.t = -1e9; };
    const onDown = () => { ptr.kick = 7; };
    const onLost = (e: Event) => { e.preventDefault(); gl = null; el.removeAttribute("data-gl"); };
    const onBack = () => { start(); kick(); };
    el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave); el.addEventListener("pointerdown", onDown);
    cv.addEventListener("webglcontextlost", onLost); cv.addEventListener("webglcontextrestored", onBack);

    return () => {
      dead = true;
      cancelAnimationFrame(painted); clearTimeout(later); cancelAnimationFrame(raf); cancelAnimationFrame(rz);
      ro?.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduced.removeEventListener?.("change", onVis);
      el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); el.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("webglcontextlost", onLost); cv.removeEventListener("webglcontextrestored", onBack);
      letters.forEach((l) => { l.el.style.transform = ""; });
      if (noteEl) noteEl.style.cssText = "";
    };
  }, [key, ground, ink]);

  const align = ["spread", "left", "spread", "right"];
  return (
    <div ref={root} className="krn-root" style={{ "--krn-g": ground, "--krn-ink": ink } as CSSProperties}>
      <style>{css}</style>
      <header className="krn-nav">
        <button type="button" className="krn-name">{name}</button>
        <nav className="krn-links" aria-label="Main">
          {links.map((l, i) => (
            <button type="button" key={l} onClick={i === links.length - 1 ? onContact : undefined}>{l}</button>
          ))}
        </nav>
      </header>
      <h1 className="krn-head" aria-label={label ?? rows.join(" ")}>
        {rows.map((row, ri) => (
          <span className="krn-row" data-a={align[ri]} aria-hidden="true" key={ri}>
            {row.trim().split(/\s+/).map((word, wi) => (
              <span className="krn-w" key={wi}>
                {Array.from(word.toUpperCase()).map((ch, ci) => (
                  <span className="krn-l" key={ci}>{ch}</span>
                ))}
                {wi === 0 && <i className="krn-bl" />}
              </span>
            ))}
          </span>
        ))}
      </h1>
      <p className="krn-note">{note}</p>
      <canvas ref={canvas} className="krn-gl" aria-hidden="true" />
    </div>
  );
}
