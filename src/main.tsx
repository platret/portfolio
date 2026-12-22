import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { introReady } from './lib/intro'
import { initRouter } from './router/router'

/** Set by index.css. In development the styles come with the scripts, so there is nothing to miss. */
const styled = () => import.meta.env.DEV || getComputedStyle(document.documentElement).getPropertyValue('--header-h') !== ''

// The first page's chunk is loaded before React renders, so there is no loading state to draw.
void initRouter().then(() => {
  if (!styled() && window.healLoad?.()) return
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  void introReady()
})
