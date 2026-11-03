import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isSelectableNode } from '@rblocks/core/cms/document.js'
import { getElementAtPoint } from '@rblocks/core/internal/editor/utils.js'

import type { Point } from '#protocol'

/** The component under a point in web view coordinates; null over the backdrop or a slot. */
export function nodeAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  { x, y }: Point,
) {
  const hit = getElementAtPoint(surface, x, y, doc.documentId)
  return hit && isSelectableNode(doc, hit.nodeId) ? hit.nodeId : null
}
