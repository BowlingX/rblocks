import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { getElementAtPoint } from '@rblocks/core/internal/editor/utils.js'

import type { Point } from '#protocol'

/** The rendered node of `doc` under a point in the page's CSS pixels, a symbol's content resolving to its ref. */
export function nodeHitAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  { x, y }: Point,
) {
  return getElementAtPoint(surface, x, y, doc.ydoc.guid)
}

/** A rendered node of a page under a point, as {@link nodeHitAt} finds it. */
export type NodeHit = NonNullable<ReturnType<typeof nodeHitAt>>
