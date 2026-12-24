import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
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

/** The app sheet in a chunk of its own. It is fetched once the page and its pictures are there, so it takes nothing of
 *  the line from them, and the first tap still finds it ready. A tap before that fetches it at once. */
export function PhoneSheet() {
  const { sheet } = useRoute()
  const [ready, setReady] = useState(false)
  // Opened before that. It stays from here on: the sheet slides away with its app still in it.
  if (sheet && !ready) setReady(true)

  useEffect(() => {
    if (ready) return
    let timer = 0
    const later = () => {
      timer = window.setTimeout(() => setReady(true), 200)
    }
    if (document.readyState === 'complete') later()
    else window.addEventListener('load', later, { once: true })
    return () => {
      window.removeEventListener('load', later)
      window.clearTimeout(timer)
    }
  }, [ready])

  if (!ready) return null
  return (
    <Suspense>
      <AppSheet />
    </Suspense>
  )
}
