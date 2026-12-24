import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { EASE_OUT } from '../lib/motion'
import { TOAST_EVENT } from '../lib/ui'

export function Toaster() {
  const [message, setMessage] = useState<{ id: number; text: string } | null>(null)

  useEffect(() => {
    let timer = 0
    const onToast = (e: Event) => {
      window.clearTimeout(timer)
      setMessage({ id: Date.now(), text: (e as CustomEvent<string>).detail })
      timer = window.setTimeout(() => setMessage(null), 2400)
    }
    window.addEventListener(TOAST_EVENT, onToast)
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast)
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] max-md:bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] max-md:font-sans z-[96] grid items-end justify-items-center px-5">
      <AnimatePresence>
        {message && (
          <m.p
            key={message.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: 'linear' } }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            // Every toast in the one cell of the grid: a new one takes the old one's place, at its own height, instead of pushing it aside.
            className="flex [grid-area:1/1] items-center gap-3 rounded-full border border-paper/15 bg-[#161616]/95 px-4 py-2 text-[0.7rem] max-md:text-[0.9375rem] max-md:leading-[1.35] text-paper shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur"
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {message.text}
          </m.p>
        )}
      </AnimatePresence>
    </div>
  )
}
