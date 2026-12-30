/** Turns the document into one of a site from right to left; returns a function that takes it back. */
export function openRightToLeftSite() {
  const root = document.documentElement
  const { dir } = root
  root.dir = 'rtl'
  return () => {
    root.dir = dir
  }
}

/** A story's `beforeEach` that runs `fresh` on a site from right to left. */
export function onRightToLeftSite(fresh?: () => void) {
  return () => {
    const close = openRightToLeftSite()
    fresh?.()
    return close
  }
}
