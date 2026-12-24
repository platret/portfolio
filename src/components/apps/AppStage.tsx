import type { App, AppShot } from '../../content/apps'
import { asset } from '../../lib/paths'
import { shotSize } from '../../lib/apps'
import { ShotVideo } from './ShotVideo'
import { copiesOf, stageShots } from './stage'

type Props = {
  app: App
  /** Play the app's screen loop, if its cover has one. One or two per page at most. */
  live?: boolean
  /** Read the pictures out. Off where the text beside them already says what the app is. */
  described?: boolean
  /** Show the screenshot for small cards (card.small, else the first wide one) instead of its cover: the one that still reads on a phone. */
  first?: boolean
  /** The picture is on the first screen of the page: load it at once, at the width given here (content/pictures.ts). */
  eager?: string
  className?: string
}

/** A screenshot from the copy that fits the size it is drawn at. The original is the last choice when it is wider than every copy. */
function Still({ app, shot, described, eager }: { app: App; shot: AppShot; described: boolean; eager?: string }) {
  const { width, height } = shotSize(shot)
  const copies = copiesOf(app, shot, width)
  const sources = copies.some((copy) => copy.width === width) ? copies : [...copies, { file: shot.file, width }]
  return (
    <img
      src={asset(shot.file)}
      srcSet={sources.map((source) => `${asset(source.file)} ${source.width}w`).join(', ')}
      // The width it has in the layout, where the browser can tell; otherwise the most it can be.
      sizes={eager ?? (shot.frame === 'phone' ? 'auto, 14rem' : 'auto, 90vw')}
      alt={described ? shot.alt : ''}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      className="block h-auto w-full"
    />
  )
}

/** An app's real screens on its own colour, standing on the bottom edge of whatever box it is put in.
 *  With a wide screenshot: the window, and one phone in front of it when the app has one.
 *  With phone screenshots only: up to three phones side by side. The box sets the height and clips. */
export function AppStage({ app, live = false, described = false, first = false, eager, className = '' }: Props) {
  const { cover, phones } = stageShots(app, first)
  const still = (shot: AppShot) => <Still app={app} shot={shot} described={described} eager={shot === cover ? eager : undefined} />

  return (
    <div className={`stage ${className}`}>
      {cover ? (
        <>
          <div className="stage__window">
            {live && cover.video ? (
              <ShotVideo
                shot={{ ...cover, video: cover.video }}
                {...shotSize(cover)}
                still={still(cover)}
                poster={copiesOf(app, cover, shotSize(cover).width).at(-1)?.file}
                corner="top"
              />
            ) : (
              still(cover)
            )}
          </div>
          {phones[0] && <div className="stage__phone stage__phone--front">{still(phones[0])}</div>}
        </>
      ) : (
        <div className="stage__phones">
          {phones.map((shot) => (
            <div key={shot.file} className="stage__phone">
              {still(shot)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
