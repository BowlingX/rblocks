/** A story's `beforeEach` that runs `fresh` on a site from right to left. */
export function onRightToLeftSite(fresh: () => void) {
  return () => {
    const root = document.documentElement
    const { dir } = root
    root.dir = 'rtl'
    fresh()
    return () => {
      root.dir = dir
    }
  }
}
