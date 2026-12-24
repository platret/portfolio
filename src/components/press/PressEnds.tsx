import files from 'virtual:press'
import { markFiles, pressMaker, pressUse } from '../../content/press'
import { site } from '../../content/site'
import { asset } from '../../lib/paths'
import { Link } from '../../router/router'
import { Bubble } from '../Bubble'
import { FileRows } from './FileRows'
import './press.css'

/** Who makes the apps, and the footer's links. */
export function PressMaker() {
  return (
    <>
      <p className="press-maker">
        {pressMaker[0]} <span className="press-quiet">{pressMaker.slice(1).join(' ')}</span>
      </p>
      <ul className="press-maker__links">
        {site.links.map((link) => (
          <li key={link.label}>
            <a href={link.href} target="_blank" rel="noreferrer" data-cursor="hover" className="press-pill tap">
              <span className="sign-name">
                <span aria-hidden="true" className="sign-name__logo">
                  <Bubble sign={{ mark: link.mark }} />
                </span>
                {link.label}
              </span>
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </li>
        ))}
        <li>
          <Link to="/about" data-cursor="hover" className="press-pill tap">
            About {site.name}
          </Link>
        </li>
      </ul>
    </>
  )
}

/** The site's own mark on the grounds it is used on, and its files. */
export function PressMark() {
  return (
    <>
      <div className="press-marks" aria-hidden="true">
        {['#f2f0eb', '#0b0b0b'].map((ground) => (
          <span key={ground} style={{ backgroundColor: ground }}>
            <img src={asset(markFiles[0].file)} alt="" width="256" height="256" loading="lazy" />
          </span>
        ))}
      </div>
      <FileRows label="The mark: files" files={files.mark} />
    </>
  )
}

export function PressUse() {
  return (
    <div className="press-use">
      <p>{pressUse.purpose}</p>
      <p>{pressUse.care}</p>
      <p>
        Something missing?{' '}
        <Link to="/press#contact" data-cursor="hover" className="press-link hit">
          Write me
        </Link>
        .
      </p>
    </div>
  )
}
