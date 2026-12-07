import { PageHead, Sheet } from '../components/PageHead'
import { Link } from '../router/router'

const LINK = 'label inline-flex min-h-11 items-center gap-2 border-b border-paper/30 transition-[color,border-color] duration-500 hover:border-paper'

/** Shown in place of a page whose code did not arrive (offline, a blocked file, a deploy in between)
 *  or that failed to render. Ships in the entry chunk, so it can always be drawn. */
export default function LoadError() {
  return (
    <>
      <PageHead left="Error" right="Not loaded" title={['This page', 'did not load.']} />
      <Sheet ground="ink" className="px-5 pb-20 pt-14 md:px-12 md:pb-[14vh] md:pt-[10vh]">
        <p className="max-w-[46ch] text-[0.85rem] leading-[1.8] text-paper/70 md:text-base">Part of the site could not be loaded. Check the connection and try again.</p>
        <ul className="mt-8 flex flex-col items-start gap-x-10 gap-y-2 sm:flex-row">
          <li>
            <button type="button" onClick={() => window.location.reload()} data-cursor="hover" className={LINK}>
              Reload the page
            </button>
          </li>
          <li>
            <Link to="/" data-cursor="hover" className={LINK}>
              Go to the home page
            </Link>
          </li>
        </ul>
      </Sheet>
    </>
  )
}
