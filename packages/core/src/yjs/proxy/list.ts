import * as Y from 'yjs'

const LIST_MARKER = '$list'
const ITEMS_KEY = 'items'
const ORDER_KEY = 'order'

export function isListContainer(value: unknown): value is Y.Map<unknown> {
  return value instanceof Y.Map && value.get(LIST_MARKER) === true
}

/**
 * Build a list container from already-converted Yjs entries. Construction never
 * reads children back through getters (which is unreliable while the container
 * is still detached); callers pass the values directly.
 */
export function buildContainer(
  entries: Array<{ key: string; value: unknown }>,
): Y.Map<unknown> {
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

export function listItems(container: Y.Map<unknown>): Y.Map<unknown> {
  return container.get(ITEMS_KEY) as Y.Map<unknown>
}

export function listOrder(container: Y.Map<unknown>): Y.Array<string> {
  return container.get(ORDER_KEY) as Y.Array<string>
}

export function listLength(container: Y.Map<unknown>): number {
  return listOrder(container).length
}

export function listKeys(container: Y.Map<unknown>): readonly string[] {
  return listOrder(container).toArray()
}

export function listItemAt(container: Y.Map<unknown>, index: number): unknown {
  const key = listOrder(container).get(index)
  return key === undefined ? undefined : listItems(container).get(key)
}

export function resolveListSegment(
  container: Y.Map<unknown>,
  segment: string,
): unknown {
  const items = listItems(container)
  if (items.has(segment)) return items.get(segment)
  const index = Number.parseInt(segment, 10)
  return Number.isNaN(index) ? undefined : listItemAt(container, index)
}

export function mintKey(): string {
  return crypto.randomUUID()
}
