import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { Overlay } from '#protocol'

import { cameraOf, type CanvasState } from '#canvas'
import { type RichtextOverlay } from '#richtext'
import { hoveredNodeId, type SelectionState } from '#selection'

type NodeRects = Overlay['selection'][number]

/** Measures a node in web view coordinates. */
export type MeasureNode = (nodeId: string) => NodeRects

function rendered(node: NodeRects) {
  return node.rects.length > 0
}

function measuredOnce(measure: MeasureNode): MeasureNode {
  const nodes = new Map<string, NodeRects>()
  return (nodeId) => getOrCreate(nodes, nodeId, () => measure(nodeId))
}

/** What native draws over the canvas under the canvas camera, each node measured once; hover only while a frame renders it. */
export function measureOverlay(
  { transform, cameraSeq }: Pick<CanvasState, 'transform' | 'cameraSeq'>,
  selection: SelectionState,
  node: MeasureNode,
  remote: Overlay['remote'],
  richtext: RichtextOverlay,
): Overlay {
  const measure = measuredOnce(node)
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure(hovered)
  return {
    camera: cameraOf(transform),
    cameraSeq,
    hover: hover && rendered(hover) ? hover : null,
    selection: selection.nodeIds.map((nodeId) => measure(nodeId)),
    remote,
    ...richtext,
  }
}
