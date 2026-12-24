const PATH = {
  right: 'M4 10h12M11 5l5 5-5 5',
  out: 'M6 14 14 6M7.5 6H14v6.5',
  down: 'M10 4v12M5 11l5 5 5-5',
  up: 'M10 16V4M5 9l5-5 5 5',
}

/** The site's arrow, drawn so it looks the same on every system: onward, out to another site, down to a file, or back up. */
export function Arrow({ to = 'right', className = 'h-4 w-4' }: { to?: keyof typeof PATH; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATH[to]} />
    </svg>
  )
}
