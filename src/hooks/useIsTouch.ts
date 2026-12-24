import { useMediaQuery } from './useMediaQuery'

export function useIsTouch(): boolean {
  return useMediaQuery('(hover: none), (pointer: coarse)')
}

/** Below this width the site shows its phone layout (src/phone): 768 px, or more when the reader's browser has larger
 *  text. In rem like every breakpoint in the CSS, so the two never pick a different layout. */
export const PHONE = '(max-width: 47.99rem)'
export const WIDE = '(min-width: 48rem)'

export function useIsMobile(): boolean {
  return useMediaQuery(PHONE)
}
