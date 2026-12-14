import type { AppFilm } from '../../content/apps'
import { asset } from '../../lib/paths'

type Props = {
  film: AppFilm
  /** The app's name, for the label under the film. */
  name: string
  className?: string
}

/** A launch film with sound. It never plays on its own: it waits for the play button, loads
 *  nothing before that but the poster, and uses the browser's own controls (keyboard, captions
 *  menu, full screen, picture in picture) rather than a homemade player. */
export function Film({ film, name, className = '' }: Props) {
  return (
    <figure className={className}>
      <div className="overflow-hidden rounded-[10px] border border-paper/10 bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
        <video
          src={asset(film.file)}
          poster={asset(film.poster)}
          width={film.width}
          height={film.height}
          controls
          playsInline
          preload="none"
          aria-label={film.alt}
          className="block h-auto w-full"
          style={{ aspectRatio: `${film.width} / ${film.height}` }}
        />
      </div>
      <figcaption className="label mt-4 flex justify-between gap-6 text-paper/55">
        <span>{name}, launch film</span>
        <span className="tabular-nums">{film.length} · sound on</span>
      </figcaption>
    </figure>
  )
}
