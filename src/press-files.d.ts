/** Every download of the press kit with its size, measured by scripts/press.ts when the site is built. */
declare module 'virtual:press' {
  const files: { kits: Record<string, import('./content/press.ts').PressFiles>; mark: import('./content/press.ts').PressFile[] }
  export default files
}
