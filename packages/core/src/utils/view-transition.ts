import { prefersReducedMotion } from './reduced-motion.js'

export function withViewTransition(doc: Document, mutate: () => void) {
  if (
    typeof doc.startViewTransition !== 'function' ||
    prefersReducedMotion(doc.defaultView)
  ) {
    mutate()
    return
  }
  doc.startViewTransition(mutate)
}
