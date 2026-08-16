import type { PageDocument, SchemaRegistry } from '#cms'

import { isIndexSegment } from '#utils/index-segment.js'
import { ITEM_ID_KEY } from '#yjs'

/** Rewrites an index path (`items.0.body`) into the `__id`-keyed form `data-richtext-field` uses; null when unresolvable. */
export function fieldDomPath(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
) {
  const segments = path.split('.')
  if (!segments.some((segment) => isIndexSegment(segment))) return path

  let current: unknown = doc.getNodeProps(nodeId)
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
