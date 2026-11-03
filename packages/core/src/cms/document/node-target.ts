import type { PageDocument } from './create-page-document.js'
import type { RelativePosition } from './page-document-placement.js'
import type { SchemaRegistry } from './types.js'

type Doc = PageDocument<SchemaRegistry>

/** Where a node goes: beside `nodeId`, or inside it, into `slotName` or else its first slot. */
export interface NodeTarget {
  nodeId: string
  position: RelativePosition
  slotName?: string | null
}

type FallbackPosition = 'after' | 'inside'

function fallbackTarget(
  doc: Doc,
  type: string,
  nodeId: string,
  position: FallbackPosition,
) {
  if (position === 'after') {
    return doc.canDropType(type, nodeId, 'after') ? nodeId : undefined
  }
  return doc
    .getChildren(nodeId)
    .find((slotId) => doc.canDropType(type, slotId, 'inside'))
}

/**
 * Where `type` lands for `nodeId`, trying `order` in turn (inside means its
 * first slot that takes the type); the document root when nothing is targeted.
 */
export function placementFor(
  doc: Doc,
  type: string,
  nodeId: string | null,
  order: readonly FallbackPosition[],
): NodeTarget | null {
  if (!nodeId) {
    return doc.canDropType(type, 'root', 'inside')
      ? { nodeId: 'root', position: 'inside' }
      : null
  }
  for (const position of order) {
    const target = fallbackTarget(doc, type, nodeId, position)
    if (target) return { nodeId: target, position }
  }
  return null
}
