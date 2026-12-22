import { useMediaQuery } from './useMediaQuery'

export function useIsTouch(): boolean {
  return useMediaQuery('(hover: none), (pointer: coarse)')
}

/** Below this width the site shows its phone layout (src/phone). */
export const PHONE = '(max-width: 767px)'

export function useIsMobile(): boolean {
  return useMediaQuery(PHONE)
}
