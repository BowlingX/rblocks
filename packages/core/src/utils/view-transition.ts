import { prefersReducedMotion } from './reduced-motion.js'

const ignoreSkipped = () => {}

export function withViewTransition(
  doc: Document,
  mutate: () => void,
  types?: string[],
) {
  if (
    typeof doc.startViewTransition !== 'function' ||
    prefersReducedMotion(doc.defaultView)
  ) {
    mutate()
    return
  }
  const transition = doc.startViewTransition(
    types ? { update: mutate, types } : mutate,
  )
  transition.ready.catch(ignoreSkipped)
}
