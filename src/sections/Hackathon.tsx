import { useEffect, useRef, useState } from 'react'
import { hackathon as hack } from '../content/hackathon'
import { AppStage } from '../components/apps/AppStage'
import { Arrow } from '../components/Arrow'
import { RichText } from '../components/RichText'
import { asset } from '../lib/paths'
import { useReducedMotion } from '../hooks/useReducedMotion'

const HOURS = 24
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')

function formatElapsed(progress: number) {
  const total = Math.round(progress * HOURS * 3600)
  return `${pad(total / 3600)}:${pad((total % 3600) / 60)}:${pad(total % 60)}`
}

// Beat i lights up once the clock passes its share of the 24 hours.
const beatAt = (i: number) => i / hack.beats.length

const BUTTON = 'tap inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-[1rem] font-medium'

/** ZentralHack: the clock runs through its 24 hours as the section scrolls by, the five things that
 *  happened light up under it, and below stand the event and what came out. */
export function Hackathon() {
  const runRef = useRef<HTMLDivElement>(null)
  const clockRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [lit, setLit] = useState(reduced ? hack.beats.length : 0)

  useEffect(() => {
    const run = runRef.current
    const clock = clockRef.current
    const bar = barRef.current
    if (!run || !clock || !bar) return

    const paint = (p: number) => {
      clock.textContent = formatElapsed(p)
      bar.style.setProperty('--p', String(p))
      const n = hack.beats.filter((_, i) => p > beatAt(i)).length
      setLit((prev) => (prev === n ? prev : n))
    }

    if (reduced) {
      paint(1)
      return
    }

    // The clock starts when its top is a fifth into the screen and is through when it is 15% from the upper edge.
    const START = 0.8
    const END = 0.15
    let frame = 0
    const measure = () => {
      frame = 0
      const at = run.getBoundingClientRect().top / window.innerHeight
      paint(Math.min(1, Math.max(0, (START - at) / (START - END))))
    }
    const ask = () => {
      frame ||= requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', ask)
      window.removeEventListener('resize', ask)
    }
  }, [reduced])

  return (
    <article id="zentralhack" aria-labelledby="zentralhack-title" className="scroll-mt-[calc(var(--header-h)+5.5rem)] font-sans">
      <div ref={runRef}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[1rem] font-medium text-paper/70">
          <p>{hack.event}</p>
          <p>{hack.month}</p>
        </div>
        <p aria-hidden="true" className="-ml-[0.03em] mt-5 font-display text-[clamp(4.4rem,22.4vw,24rem)] leading-[0.8] tracking-[-0.065em] tabular-nums">
          <span ref={clockRef}>{reduced ? '24:00:00' : '00:00:00'}</span>
        </p>
        <span className="sr-only">A 24 hour hackathon.</span>

        <div ref={barRef} className="hack-run mt-8 md:mt-12">
          <div aria-hidden="true" className="hack-run__line" />
          <ol className="grid gap-x-6 gap-y-6 md:grid-cols-5">
            {hack.beats.map((beat, i) => (
              <li key={beat.label} className={`transition-opacity duration-500 ${i < lit ? '' : 'opacity-70'}`}>
                <p className="flex items-center gap-2.5 text-[1.15rem] font-bold tracking-[-0.025em] md:block">
                  <span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-full transition-colors duration-500 md:hidden ${i < lit ? 'bg-accent' : 'bg-paper/30'}`} />
                  {beat.label}
                </p>
                <p className="mt-1.5 max-w-[34ch] text-pretty pl-5 text-[0.95rem] leading-[1.5] text-paper/75 md:pl-0">
                  <RichText text={beat.detail} />
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="mt-16 grid grid-cols-1 gap-x-8 gap-y-10 md:mt-28 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <p className="text-[1rem] font-medium text-paper/70">
            {hack.name}, {hack.team.charAt(0).toLowerCase() + hack.team.slice(1)}
          </p>
          <h2 id="zentralhack-title" className="mt-3 text-balance font-display text-[clamp(2.4rem,4.4vw,4.5rem)] leading-[0.92] tracking-[-0.05em]">
            {hack.title.join(' ')}
          </h2>
          <p className="mt-5 max-w-[46ch] text-pretty text-[1.1rem] leading-[1.5] text-paper/80">
            <RichText text={hack.text} />
          </p>
          <p className="mt-4 max-w-[46ch] text-pretty text-[1.1rem] leading-[1.5] text-paper/80">
            <RichText text={hack.built} />
          </p>
          <p className="mt-4 text-[0.95rem] text-paper/70">{hack.track}</p>
          <div className="mt-8 flex flex-wrap gap-2">
            {hack.links.map((link, i) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className={`${BUTTON} ${i === 0 ? 'bg-[#ff4a17] text-ink hover:bg-[#ff6a3f]' : 'border border-paper/25 hover:border-paper/60 hover:bg-paper/10'}`}
              >
                {link.label}
                <span className="sr-only"> of {hack.name}</span>
                <Arrow to="out" />
              </a>
            ))}
          </div>
        </div>
        {/* The sign and I fill the upper two thirds of the picture; the floor below is cut off. */}
        <img
          src={asset(hack.photo.file)}
          srcSet={`${asset(hack.photo.small)} 900w, ${asset(hack.photo.file)} ${hack.photo.size}w`}
          sizes="(min-width: 1024px) 58vw, 100vw"
          alt={hack.photo.alt}
          width={hack.photo.size}
          height={hack.photo.size}
          loading="lazy"
          decoding="async"
          className="aspect-[3/2] w-full rounded-[1.75rem] object-cover object-[50%_8%] lg:col-span-7"
        />
        {/* What came out, on its own colour: the website, and the iPhone app beside it. Wide and narrow, like the cards on the Apps page. */}
        <div className="grid gap-3 md:gap-5 lg:col-span-12 lg:grid-cols-12">
          {[hack.stages.web, hack.stages.phones].map((stage, i) => (
            <div key={i} className={`overflow-hidden rounded-[1.75rem] ${i === 0 ? 'lg:col-span-8' : 'lg:col-span-4'}`} style={{ backgroundColor: stage.card.tint }}>
              <AppStage app={stage} described className="h-[16rem] pt-4 md:h-[clamp(20rem,34vw,34rem)]" />
            </div>
          ))}
        </div>
      </div>
    </article>
  )
}
