/** The name on the phone's first screen, drawn as one word. The A is the mark (public/favicon.svg), untouched and in
 *  its own coordinates. L, E and X are drawn to it instead of set in a font: every slant is the 30 degrees of the A's
 *  long leg, the arms end in the cut of its bar, and the foot of the L is as high as the space under that bar.
 *  The gaps are set by eye: L stands closest to the A, whose leg already leaves a wedge of air above it. */
export function NameLockup({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="23 34 622.5 188" aria-hidden="true" className={className} fill="currentColor">
      <path fillRule="evenodd" d="M23 222 131.55 34H195L233 222H180L173 179H119L140.94 141H167L158 86L79.48 222Z" />
      <path d="M238 34H289V179H347L322.2 222H238Z" />
      <path d="M356.5 34H475L453 72H407.5V107.5H467L446.2 143.5H407.5V179H483.4L458.6 222H356.5Z" />
      <path d="M487 34H537L564.3 81.2 591.5 34H645.5L591.3 128 645.5 222H595.5L566.3 171.3 537 222H483L539.3 124.5Z" />
    </svg>
  )
}
