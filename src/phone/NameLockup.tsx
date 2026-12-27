/** The name on the phone's first screen, drawn as one word. The A is the mark (public/favicon.svg), untouched and in
 *  its own coordinates. L, E and X are drawn to it instead of set in a font: every slant is the 30 degrees of the A's
 *  long leg, the arms end in the cut of its bar, and the foot of the L is as high as the space under that bar. */
export function NameLockup({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="23 34 622.5 188" aria-hidden="true" className={className} fill="currentColor">
      <path fillRule="evenodd" d="M23 222 131.55 34H195L233 222H180L173 179H119L140.94 141H167L158 86L79.48 222Z" />
      <path d="M239 34H290V179H353.4L328.6 222H239Z" />
      <path d="M359 34H482L460 72H410V107.5H473.4L452.6 143.5H410V179H483.4L458.6 222H359Z" />
      <path d="M487 34H537L564.3 81.2 591.5 34H645.5L591.3 128 645.5 222H595.5L566.3 171.3 537 222H483L539.3 124.5Z" />
    </svg>
  )
}
