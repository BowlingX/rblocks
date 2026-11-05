import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isSelectableNode } from '@rblocks/core/cms/document.js'

import type { Point } from '#protocol'

import { nodeHitAt } from '#canvas/node-at-point.js'

/** The component under a point in the page's CSS pixels; null over the backdrop or a slot. */
export function nodeAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  point: Point,
) {
  const hit = nodeHitAt(surface, doc, point)
  return hit && isSelectableNode(doc, hit.nodeId) ? hit.nodeId : null
}
