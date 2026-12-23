import { useEffect } from 'react'
import { prefetch } from '../router/router'
import { Figures } from '../sections/Figures'
import { Hero } from '../sections/Hero'
import { HomeApps } from '../sections/HomeApps'
import { HomeDoors } from '../sections/HomeDoors'
import { Statement } from '../sections/Statement'

export default function Home() {
  // The apps index is the likeliest next page: fetch its chunk once the browser is idle.
  useEffect(() => {
    const run = () => prefetch('/apps')
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run)
      return () => window.cancelIdleCallback(id)
    }
    const timer = setTimeout(run, 1500)
    return () => clearTimeout(timer)
  }, [])

  // Orange scene, paper statement, the apps and the newest one's film on ink, paper results, ink index, orange close (the footer).
  return (
    <>
      <Hero />
      <Statement />
      <HomeApps />
      <Figures />
      <HomeDoors />
    </>
  )
}
