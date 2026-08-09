export function withViewTransition(doc: Document, mutate: () => void) {
  const reducedMotion = doc.defaultView?.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  ).matches
  if (typeof doc.startViewTransition !== 'function' || reducedMotion) {
    mutate()
    return
  }
  doc.startViewTransition(mutate)
}
