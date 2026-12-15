import { useEffect, useState } from 'react'

/** Share of the screen height at which a section becomes the active one. */
const LINE = 0.45

/** Id of the last section whose top has passed a line 45% down the screen, or null above the first one.
 *  Read again each time a section crosses the line, so a jump over several sections
 *  (the End key, a hash link) still ends on the right one. `ids` must be a stable array. */
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const sections = ids.map((id) => document.getElementById(id)).filter((el) => el !== null)
    const read = () => {
      const line = window.innerHeight * LINE
      setActive(sections.findLast((el) => el.getBoundingClientRect().top <= line)?.id ?? null)
    }
    const observer = new IntersectionObserver(read, {
      // Everything above the line counts, however far up.
      rootMargin: `1000000px 0px -${100 - LINE * 100}% 0px`,
    })
    for (const el of sections) observer.observe(el)
    return () => observer.disconnect()
  }, [ids])

  return active
}
