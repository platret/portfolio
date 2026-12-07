import GlyphSmoke from '../components/design/GlyphSmoke'
import { DotChase } from '../components/DotChase'
import { PageHead, Sheet } from '../components/PageHead'
import { Link, useRoute } from '../router/router'

const LINK = 'label inline-flex min-h-11 items-center gap-2 border-b border-paper/30 transition-[color,border-color] duration-500 hover:border-paper'

/** Rendered in place for unknown paths: the URL is kept. */
export default function NotFound() {
  const { pathname } = useRoute()

  return (
    <>
      <PageHead
        left="404"
        right="Not found"
        title={['Nothing', 'here.']}
        // Glyph smoke as the ground: nothing here but smoke, set in the orange's own darker shade. The pointer chars it black.
        backdrop={<GlyphSmoke tone="#0b0b0b" ink="#c8360b" ground="#ff4a17" size={14} speed={0.8} />}
      />
      <Sheet ground="ink">
        <div className="px-5 pb-20 pt-14 md:px-12 md:pb-[14vh] md:pt-[10vh]">
        <p className="max-w-[46ch] break-words text-[0.85rem] leading-[1.8] text-paper/70 md:text-base">There is no page at {pathname}.</p>
        <ul className="mt-8 flex flex-col items-start gap-x-10 gap-y-2 sm:flex-row">
          <li>
            <Link to="/" data-cursor="hover" className={LINK}>
              Go to the home page
            </Link>
          </li>
          <li>
            <Link to="/apps" data-cursor="hover" className={LINK}>
              Browse all apps
            </Link>
          </li>
        </ul>
        <DotChase />
        </div>
      </Sheet>
    </>
  )
}
