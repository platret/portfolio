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
    if (theme) theme.content = color
    return () => {
      html.style.backgroundColor = ''
      html.style.removeProperty('--page-ground')
      if (theme && before) theme.content = before
    }
  }, [color])
}

export const ORANGE = '#ff4a17'
export const PAPER = '#f2f0eb'
