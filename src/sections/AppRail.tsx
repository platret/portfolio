import { useMemo, useState } from 'react'
import { AppIcon } from '../components/apps/AppIcon'
import ChannelRail, { type Channel } from '../components/design/ChannelRail'
import { apps, type App } from '../content/apps'
import { useIsMobile } from '../hooks/useIsTouch'
import { appBySlug, featuredApps } from '../lib/apps'
import { asset } from '../lib/paths'
import { Link, navigate } from '../router/router'

/** Small counts in words, as the heading says them. */
const NUMBER: Record<number, string> = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight' }

const KIND: Record<App['kind'], string> = {
  ios: 'iPhone',
  mac: 'Mac',
  web: 'Web',
  game: 'Game',
  desktop: 'Desktop',
  tool: 'Tool',
  extension: 'Extension',
}

/** A portrait card wants a phone screenshot. Without one, the left of the first screenshot. */
function cover(app: App): { image: string; crop: string } {
  const phone = app.screenshots.find((shot) => shot.frame === 'phone')
  if (phone) return { image: asset(phone.file), crop: '50% 0%' }
  return { image: asset(app.screenshots[0].file), crop: '0% 20%' }
}

/** On a phone: the same apps as plain cards on a native swipe, snapping one at a time.
 *  No animation loop, so it scrolls as smoothly as the phone does. */
function SwipeCards({ channels }: { channels: Channel[] }) {
  return (
    <ul
      aria-label="Featured apps"
      data-lenis-prevent-horizontal
      className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ scrollPaddingInline: '1.25rem' }}
    >
      {channels.map((channel, i) => {
        const app = channel.id ? appBySlug(channel.id) : undefined
        return (
          <li key={channel.id ?? i} className="w-[min(78vw,20rem)] shrink-0 snap-start">
            <Link to={`/apps/${channel.id}`} className="group block">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-[#161616]">
                <img
                  src={channel.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  // a phone shot starts below its status bar
                  style={{ objectPosition: app?.screenshots.some((shot) => shot.frame === 'phone') ? '50% 11%' : '50% 0%' }}
                />
              </span>
              <span className="mt-4 flex items-center gap-3">
                {app && <AppIcon app={app} size={40} />}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[1.1rem] font-semibold tracking-[-0.02em]">{channel.title}</span>
                    <span className="label shrink-0 text-paper/45">
                      {channel.tag}, {channel.meta}
                    </span>
                  </span>
                  <span className="block truncate text-[0.8rem] text-paper/60">{channel.sub}</span>
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** The featured apps on a rail: Construct Design's Channel rail, with app screenshots for photos
 *  and the year where the follower counts were. Press the middle card to open the app. */
export function AppRail() {
  const channels = useMemo<Channel[]>(
    () =>
      featuredApps
        .filter((app) => app.screenshots.length > 0)
        .map((app) => ({ kind: 'photo', ...cover(app), tag: KIND[app.kind], title: app.name, sub: app.tagline, meta: app.year, id: app.slug })),
    [],
  )
  const [live, setLive] = useState<Channel | undefined>(channels[Math.min(2, channels.length - 1)])
  const open = (channel: Channel) => channel.id && navigate(`/apps/${channel.id}`)
  const phone = useIsMobile()

  return (
    <section aria-labelledby="apps-title" className="overflow-hidden px-5 py-20 md:px-12 md:py-[16vh]">
      <div className="grid gap-12 md:grid-cols-12 md:items-end md:gap-x-8">
        <div className="md:col-span-5">
          <p className="label text-paper/50">Apps</p>
          <h2 id="apps-title" className="mt-5 font-display text-[clamp(3.2rem,6.6vw,7.5rem)] leading-[0.86] tracking-[-0.05em]">
            {apps.length} apps.
            <br />
            <span className="text-paper/45">{NUMBER[channels.length] ?? channels.length} here.</span>
          </h2>
          <p className="mt-8 max-w-[34ch] text-[0.8rem] leading-[1.75] text-paper/65 md:mt-12 md:text-sm">
            iPhone apps, Mac apps, web apps and developer tools. {phone ? 'Swipe through, tap one to open it.' : 'Drag the rail, or press the card in the middle to open it.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-x-8">
            {!phone && live?.id && (
              <Link to={`/apps/${live.id}`} className="label inline-flex min-h-11 items-center gap-2 border-b border-paper/25 transition-[color,border-color] duration-500 hover:border-paper">
                Open {live.title} <span aria-hidden="true">→</span>
              </Link>
            )}
            <Link to="/apps" className="label inline-flex min-h-11 items-center gap-2 text-paper/60 transition-[color,border-color] duration-500 hover:text-paper">
              All {apps.length} apps <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        {phone ? (
          <div className="min-w-0 font-sans">
            <SwipeCards channels={channels} />
          </div>
        ) : (
          <div className="h-[min(30rem,70svh)] min-h-[22rem] font-sans md:col-span-7">
            <ChannelRail channels={channels} label="Featured" liveLabel="OPEN" noun="app" onLive={setLive} onOpen={open} interval={4.5} sound={false} />
          </div>
        )}
      </div>
    </section>
  )
}
