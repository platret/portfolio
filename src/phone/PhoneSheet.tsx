import { lazy, Suspense, useEffect } from 'react'

const load = () => import('./AppSheet')
const AppSheet = lazy(load)

/** The app sheet in a chunk of its own, fetched as soon as the page has settled, so the first tap finds it ready. */
export function PhoneSheet() {
  useEffect(() => {
    const timer = window.setTimeout(() => void load().catch(() => {}), 600)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <Suspense>
      <AppSheet />
    </Suspense>
  )
}
