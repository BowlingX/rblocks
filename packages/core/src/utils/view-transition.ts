// oxlint-disable-next-line react-doctor/no-flush-sync -- runs inside the startViewTransition update, which must apply the DOM change synchronously
import { flushSync } from 'react-dom'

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

/** Commits a React update inside the view transition, so the new snapshot captures it. */
export function withReactViewTransition(
  doc: Document,
  update: () => void,
  types?: string[],
) {
  withViewTransition(doc, () => flushSync(update), types)
}
