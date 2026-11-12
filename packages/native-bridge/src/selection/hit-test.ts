import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isSelectableNode } from '@rblocks/core/cms/document.js'

import type { Point } from '#protocol'

import { type NodeHit, nodeHitAt } from '#canvas/node-at-point.js'

/** The component a node hit is on; null over the backdrop or a slot. */
export function componentOf(
  doc: PageDocument<SchemaRegistry>,
  hit: NodeHit | null,
) {
  return hit && isSelectableNode(doc, hit.nodeId) ? hit.nodeId : null
}

/** The component under a point in the page's CSS pixels; see {@link componentOf}. */
export function nodeAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  point: Point,
) {
  return componentOf(doc, nodeHitAt(surface, doc, point))
}
