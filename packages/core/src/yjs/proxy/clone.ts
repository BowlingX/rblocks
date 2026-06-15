import * as Y from 'yjs'

import { buildContainer, isListContainer, listItems, listKeys } from './list.js'

function cloneFragmentChildren(source: Y.XmlFragment) {
  return source.toArray().map((c) => c.clone()) as (Y.XmlElement | Y.XmlText)[]
}

export function cloneFragment(source: Y.XmlFragment): Y.XmlFragment {
  const next = new Y.XmlFragment()
  next.insert(0, cloneFragmentChildren(source))
  return next
}

/**
 * A Yjs type can only live in one place, so an already-integrated fragment must
 * be cloned before reuse; a detached one can be moved in directly.
 */
export function cloneFragmentIfAttached(source: Y.XmlFragment): Y.XmlFragment {
  return source.doc === null ? source : cloneFragment(source)
}

export function cloneYValue(value: unknown): unknown {
  if (value instanceof Y.XmlFragment) {
    return cloneFragment(value)
  }
  if (isListContainer(value)) {
    const srcItems = listItems(value)
    return buildContainer(
      listKeys(value).map((key) => ({
        key,
        value: cloneYValue(srcItems.get(key)),
      })),
    )
  }
  if (value instanceof Y.Map) {
    const next = new Y.Map<unknown>()
    for (const [key, val] of value.entries()) {
      next.set(key, cloneYValue(val))
    }
    return next
  }
  if (value instanceof Y.Array) {
    const next = new Y.Array<unknown>()
    next.push(value.toArray().map((v) => cloneYValue(v)))
    return next
  }
  return value
}
