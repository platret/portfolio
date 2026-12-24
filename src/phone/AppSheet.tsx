import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Drawer } from '@base-ui/react/drawer'
import { appBySlug } from '../lib/apps'
import { lockScroll } from '../lib/scroll'
import { closeSheet, useRoute } from '../router/router'
import { AppBody, AppTop } from './AppBody'

/** An app as a sheet over the page it was opened from. Pull it down, tap beside it, press Escape or go
 *  back to close it. Base UI's Drawer brings the drag, the focus trap and the hand-over between
 *  scrolling the content and pulling the sheet; the look and the motion are in index.css. */
export default function AppSheet() {
  const { sheet, commit } = useRoute()
  const open = sheet !== null
  // The sheet keeps showing its app while it slides away.
  const [slug, setSlug] = useState(sheet)
  if (sheet && sheet !== slug) setSlug(sheet)
  const app = slug ? appBySlug(slug) : undefined
  const popup = useRef<HTMLDivElement>(null)
  const openedAt = useRef(commit)

  useLayoutEffect(() => {
    if (!open) return
    const html = document.documentElement
    html.style.setProperty('--sheet-y', `${window.scrollY}px`)
    html.toggleAttribute('data-sheet', true)
    lockScroll(true)
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const ground = theme?.content
    const dimmed = getComputedStyle(html).backgroundColor
    if (theme) theme.content = dimmed
    return () => {
      html.toggleAttribute('data-sheet', false)
      // #0a0a0a: a screenshot was open in the sheet and closes in the same step, a jump of two entries back. It
      // would put the dimmed colour back that it found.
      if (theme && ground && (theme.content === dimmed || theme.content === '#0a0a0a')) theme.content = ground
      lockScroll(false)
    }
  }, [open])

  useEffect(() => {
    if (open) openedAt.current = commit
  }, [open, commit])

  return (
    // Not the library's own scroll lock: see .app-sheet__backdrop in index.css.
    <Drawer.Root modal="trap-focus" open={open} onOpenChange={(next) => !next && closeSheet()} swipeDirection="down">
      <Drawer.Portal>
        <Drawer.Backdrop className="app-sheet__backdrop" />
        <Drawer.Viewport className="app-sheet__viewport">
          {/* After a link to another page focus belongs to that page's heading, not to the icon behind. */}
          <Drawer.Popup ref={popup} initialFocus={popup} finalFocus={() => openedAt.current === commit} className="app-sheet phone ground-paper">
            <div className="relative z-10 flex h-11 flex-none items-center justify-center">
              <span aria-hidden="true" className="h-[5px] w-10 rounded-full bg-ink/20" />
              <Drawer.Close aria-label="Close" className="press absolute right-3 top-2.5 grid size-11 place-items-center">
                <span className="grid size-8 place-items-center rounded-full bg-ink/[0.08]">
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="m5 5 10 10M15 5 5 15" />
                  </svg>
                </span>
              </Drawer.Close>
            </div>
            {app && (
              <div key={app.slug} data-lenis-prevent className="app-sheet__scroll">
                <div className="mb-6 px-5 pr-14 pt-2">
                  <AppTop app={app} name={<Drawer.Title render={<h2 />}>{app.name}</Drawer.Title>} />
                </div>
                <AppBody app={app} />
              </div>
            )}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
