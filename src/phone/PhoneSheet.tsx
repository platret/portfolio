import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { useRoute } from '../router/router'

/** Stands in when the sheet's code did not arrive: the address is already the app's, so the browser opens its page. */
function NoSheet() {
  const { sheet } = useRoute()
  useEffect(() => {
    if (sheet) window.location.reload()
  }, [sheet])
  return null
}

const load = () => import('./AppSheet')
// Never rejects: an error here would take the whole site down, not only the sheet.
const AppSheet = lazy<ComponentType>(() => load().catch(load).catch(() => ({ default: NoSheet })))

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
