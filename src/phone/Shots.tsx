import { useRef } from 'react'
import type { App, AppShot } from '../content/apps'
import { ShotVideo } from '../components/apps/ShotVideo'
import { copiesOf, copySet } from '../components/apps/stage'
import { bringIntoStrip, useShotViewer } from '../components/apps/useShotViewer'
import { SIZES } from '../content/pictures'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { shotSize } from '../lib/apps'
import { asset } from '../lib/paths'

function Row({ app, shots, label, first }: { app: App; shots: AppShot[]; label: string; first: boolean }) {
  const phone = shots[0].frame === 'phone'
  const ref = useRef<HTMLUListElement>(null)
  const viewer = useShotViewer(app, shots, ref)
  const reduced = useReducedMotion()
  return (
    <>
      <ul ref={ref} aria-label={`${app.name}, ${label}`} data-lenis-prevent-horizontal className="phone-shots">
        {shots.map((shot, i) => {
          const { width, height } = shotSize(shot)
          const copies = copiesOf(app, shot, width)
          const image = (
            <img
              data-shot={i}
              sizes={phone ? SIZES.phoneShot : SIZES.wideShot}
              srcSet={copySet(copies, asset)}
              src={asset(copies[0].file)}
              alt={shot.alt}
              width={width}
              height={height}
              loading={first && i === 0 ? 'eager' : 'lazy'}
              fetchPriority={first && i === 0 ? 'high' : undefined}
              decoding="async"
              className="block h-auto w-full object-cover object-top"
              // Wide shots of different heights share one shape, so the row has one lower edge. A tap opens them whole.
              style={{ aspectRatio: phone ? `${width} / ${height}` : '1.6' }}
            />
          )
          return (
            <li
              key={shot.file}
              // The browser leaves a picture alone that is a sliver in view, so the keyboard would stand on one that cannot be seen.
              onFocus={(event) => {
                if (ref.current && event.target.matches(':focus-visible')) bringIntoStrip(ref.current, event.currentTarget)
              }}
              // A wide picture leaves the gutter, the gap and 3rem of the next one.
              className={phone ? 'w-[min(58vw,15rem)]' : shots.length > 1 ? 'w-[min(84vw,100vw-5.125rem)]' : 'w-[84vw]'}
            >
              {/* The box cuts off what lies outside it, so it draws the ring of the link inside. */}
              <div className={`overflow-hidden bg-[#141614] outline-offset-3 has-[a:focus-visible]:outline-2 shadow-[0_0_0_1px_rgb(11_11_11/0.12),0_18px_36px_-18px_rgb(11_11_11/0.45)] ${phone ? 'rounded-[1.75rem]' : 'rounded-[0.875rem]'}`}>
                {/* With reduced motion a loop is a still like the others. */}
                {shot.video && !reduced ? (
                  <div data-shot={i} className="relative">
                    {/* Over the loop and under its Pause button: a link may not hold a button. */}
                    <a {...viewer.link(i)} href={asset(shot.file)} target="_blank" rel="noreferrer" className="absolute inset-0 z-[1]">
                      <span className="sr-only">Open the full-size screenshot: {shot.alt}</span>
                    </a>
                    <ShotVideo shot={{ ...shot, video: shot.video }} width={width} height={height} still={image} poster={copies.at(-1)?.file} corner="top" described />
                  </div>
                ) : (
                  <a {...viewer.link(i)} href={asset(shot.file)} target="_blank" rel="noreferrer" className="block">
                    <span className="sr-only">Open the full-size screenshot: </span>
                    {image}
                  </a>
                )}
              </div>
              {shot.caption && <p className="mt-3 text-pretty px-1 text-[0.9375rem] leading-[1.4] text-ink/65">{shot.caption}</p>}
            </li>
          )
        })}
      </ul>
      {viewer.layer}
    </>
  )
}

/** The app's screenshots as rows to swipe through: phones in one, wide ones in another. */
export function Shots({ app }: { app: App }) {
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone')
  const wide = app.screenshots.filter((shot) => shot.frame !== 'phone')
  return (
    <div className="flex flex-col gap-11">
      {phones.length > 0 && <Row app={app} shots={phones} label="phone screenshots" first />}
      {wide.length > 0 && <Row app={app} shots={wide} label="wide screenshots" first={phones.length === 0} />}
    </div>
  )
}
