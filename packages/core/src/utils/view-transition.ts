// oxlint-disable-next-line react-doctor/no-flush-sync -- runs inside the startViewTransition update, which must apply the DOM change synchronously
import { flushSync } from 'react-dom'

import { prefersReducedMotion } from './reduced-motion.js'

const SCOPE_ATTRIBUTE = 'data-blocks-view-transition'
const latestTransition = new WeakMap<Document, ViewTransition>()

const ignoreSkipped = () => {}

/** Animates `mutate`; a `scope` marks the root element as `data-blocks-view-transition` for CSS that applies only during that transition. */
export function withViewTransition(
  doc: Document,
  mutate: () => void,
  scope?: string,
) {
  if (
    typeof doc.startViewTransition !== 'function' ||
    prefersReducedMotion(doc.defaultView)
  ) {
    mutate()
    return
  }
  const root = doc.documentElement
  if (scope) root.setAttribute(SCOPE_ATTRIBUTE, scope)
  else root.removeAttribute(SCOPE_ATTRIBUTE)
  const transition = doc.startViewTransition(mutate)
  latestTransition.set(doc, transition)
  transition.ready.catch(ignoreSkipped)
  const clearScope = () => {
    if (latestTransition.get(doc) !== transition) return
    latestTransition.delete(doc)
    root.removeAttribute(SCOPE_ATTRIBUTE)
  }
  void transition.finished.then(clearScope, clearScope)
}

/** Commits a React update inside the view transition, so the new snapshot captures it. */
export function withReactViewTransition(
  doc: Document,
  update: () => void,
  scope?: string,
) {
  withViewTransition(doc, () => flushSync(update), scope)
}
