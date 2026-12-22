import type { App, AppShot } from '../../content/apps'
import { asset } from '../../lib/paths'
import { shotSize } from '../../lib/apps'
import { ShotVideo } from './ShotVideo'

type Props = {
  app: App
  /** Play the app's screen loop, if its cover has one. One or two per page at most. */
  live?: boolean
  /** Read the pictures out. Off where the text beside them already says what the app is. */
  described?: boolean
  /** Show the app's first wide screenshot instead of its cover: the one that still reads on a phone. */
  first?: boolean
  className?: string
}

function Still({ shot, described }: { shot: AppShot; described: boolean }) {
  const { width, height } = shotSize(shot)
  return <img src={asset(shot.file)} alt={described ? shot.alt : ''} width={width} height={height} loading="lazy" decoding="async" className="block h-auto w-full" />
}

/** An app's real screens on its own colour, standing on the bottom edge of whatever box it is put in.
 *  With a wide screenshot: the window, and one phone in front of it when the app has one.
 *  With phone screenshots only: up to three phones side by side. The box sets the height and clips. */
export function AppStage({ app, live = false, described = false, first = false, className = '' }: Props) {
  const cover = (first ? undefined : app.screenshots.find((shot) => shot.file === app.card.cover)) ?? app.screenshots.find((shot) => shot.frame !== 'phone')
  const phones = app.screenshots.filter((shot) => shot.frame === 'phone')

  return (
    <div className={`stage ${className}`}>
      {cover && cover.frame !== 'phone' ? (
        <>
          <div className="stage__window">
            {live && cover.video ? (
              <ShotVideo
                shot={{ ...cover, video: cover.video }}
                {...shotSize(cover)}
                still={<Still shot={cover} described={described} />}
                corner="top"
              />
            ) : (
              <Still shot={cover} described={described} />
            )}
          </div>
          {phones[0] && (
            <div className="stage__phone stage__phone--front">
              <Still shot={phones[phones.length - 1]} described={described} />
            </div>
          )}
        </>
      ) : (
        <div className="stage__phones">
          {phones.slice(0, 3).map((shot) => (
            <div key={shot.file} className="stage__phone">
              <Still shot={shot} described={described} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
