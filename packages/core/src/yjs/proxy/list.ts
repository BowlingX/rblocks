import * as Y from 'yjs'

import { parseIndexSegment } from '#utils/index-segment.js'

const LIST_MARKER = '$list'
const ITEMS_KEY = 'items'
const ORDER_KEY = 'order'

export function isListContainer(value: unknown): value is Y.Map<unknown> {
  return (
    value instanceof Y.Map &&
    value.get(LIST_MARKER) === true &&
    value.get(ITEMS_KEY) instanceof Y.Map &&
    value.get(ORDER_KEY) instanceof Y.Array
  )
}

/**
 * Build a list container from already-converted Yjs entries. Construction never
 * reads children back through getters (which is unreliable while the container
 * is still detached); callers pass the values directly.
 */
export function buildContainer(
  entries: Array<{ key: string; value: unknown }>,
) {
  const items = new Y.Map<unknown>()
  const order = new Y.Array<string>()
  for (const { key, value } of entries) items.set(key, value)
  if (entries.length > 0) order.push(entries.map((e) => e.key))

  const container = new Y.Map<unknown>()
  container.set(LIST_MARKER, true)
  container.set(ITEMS_KEY, items)
  container.set(ORDER_KEY, order)
  return container
}

export function listItems(container: Y.Map<unknown>) {
  return container.get(ITEMS_KEY) as Y.Map<unknown>
}

export function listOrder(container: Y.Map<unknown>) {
  return container.get(ORDER_KEY) as Y.Array<string>
}

export function listLength(container: Y.Map<unknown>) {
  return listOrder(container).length
}

export function listKeys(container: Y.Map<unknown>) {
  return listOrder(container).toArray()
}

export function listItemAt(container: Y.Map<unknown>, index: number) {
  const key = listOrder(container).get(index)
  return key === undefined ? undefined : listItems(container).get(key)
}

export function resolveListSegment(container: Y.Map<unknown>, segment: string) {
  const items = listItems(container)
  if (items.has(segment)) return items.get(segment)
  const index = parseIndexSegment(segment)
  return index === undefined ? undefined : listItemAt(container, index)
}

export function mintKey() {
  return crypto.randomUUID()
}
