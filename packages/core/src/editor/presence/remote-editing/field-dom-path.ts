import type { PageDocument, SchemaRegistry } from '#cms'

import { isIndexSegment } from '#utils/index-segment.js'
import { ITEM_ID_KEY } from '#yjs'

/** Rewrites an index path (`items.0.body`) of `values` into its `__id`-keyed form; null when unresolvable. */
export function domPathIn(values: unknown, path: string) {
  const segments = path.split('.')
  if (!segments.some((segment) => isIndexSegment(segment))) return path

  let current = values
  const domSegments: string[] = []
  for (const segment of segments) {
    if (current === null || typeof current !== 'object') return null
    const next = (current as Record<string, unknown>)[segment]
    if (isIndexSegment(segment)) {
      if (next === null || typeof next !== 'object') return null
      const id = (next as Record<string, unknown>)[ITEM_ID_KEY]
      domSegments.push(typeof id === 'string' ? id : segment)
    } else {
      domSegments.push(segment)
    }
    current = next
  }
  return domSegments.join('.')
}

/** Rewrites an index path of a node's props into the `__id`-keyed form `data-richtext-field` uses; null when unresolvable. */
export function fieldDomPath(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
) {
  return domPathIn(doc.getNodeProps(nodeId), path)
}

function itemIndex(list: readonly unknown[], id: string) {
  return list.findIndex(
    (item) =>
      item !== null &&
      typeof item === 'object' &&
      (item as Record<string, unknown>)[ITEM_ID_KEY] === id,
  )
}

function indexSegment(current: object, segment: string) {
  if (!Array.isArray(current) || isIndexSegment(segment)) return segment
  const index = itemIndex(current, segment)
  return index < 0 ? null : String(index)
}

/** Rewrites an `__id`-keyed path (`items.<id>.body`) of `values` into its index form; index paths pass through, null when unresolvable. */
export function indexPathIn(values: unknown, domPath: string) {
  let current = values
  const segments: string[] = []
  for (const segment of domPath.split('.')) {
    if (current === null || typeof current !== 'object') return null
    const next = indexSegment(current, segment)
    if (next === null) return null
    segments.push(next)
    current = (current as Record<string, unknown>)[next]
  }
  return segments.join('.')
}

/** Rewrites a `data-richtext-field` path of a node's props into the index form; see {@link indexPathIn}. */
export function fieldIndexPath(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  domPath: string,
) {
  return indexPathIn(doc.getNodeProps(nodeId), domPath)
}
