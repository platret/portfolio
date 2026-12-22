import { useLayoutEffect } from 'react'

/** Colours what lies behind the page (the status bar, and the space a pull past the top shows)
 *  like the top of the page. */
export function usePageGround(color: string) {
  useLayoutEffect(() => {
    const html = document.documentElement
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const before = theme?.content
    html.style.backgroundColor = color
    html.style.setProperty('--page-ground', color)
    // The status bar stays black with the intro and changes when the cover opens.
    const paint = () => {
      if (theme) theme.content = color
    }
    if (window.intro?.open === false) window.addEventListener('intro:open', paint, { once: true })
    else paint()
    return () => {
      window.removeEventListener('intro:open', paint)
      html.style.backgroundColor = ''
      html.style.removeProperty('--page-ground')
      if (theme && before) theme.content = before
    }
  }, [color])
}

export const ORANGE = '#ff4a17'
export const PAPER = '#f2f0eb'
