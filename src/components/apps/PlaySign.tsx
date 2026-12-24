/** The signs on the buttons that start and stop a moving picture, drawn so they look the same on every system. */
export function PlaySign({ pause = false }: { pause?: boolean }) {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="flex-none">
      <path d={pause ? 'M3 2.75h1.5v8.5H3zM9.5 2.75H11v8.5H9.5z' : 'M4 2.5v9l7.5-4.5z'} />
    </svg>
  )
}
