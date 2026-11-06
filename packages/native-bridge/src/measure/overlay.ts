import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { Overlay } from '#protocol'

import { type RichtextOverlay } from '#richtext'
import { hoveredNodeId, type SelectionState } from '#selection'

type NodeRects = Overlay['selection'][number]

/** Measures a node in world coordinates. */
export type MeasureNode = (nodeId: string) => NodeRects

function rendered(node: NodeRects) {
  return node.rects.length > 0
}

function measuredOnce(measure: MeasureNode): MeasureNode {
  const nodes = new Map<string, NodeRects>()
  return (nodeId) => getOrCreate(nodes, nodeId, () => measure(nodeId))
}

/** What native draws over the canvas in world coordinates, each node measured once; hover only while a frame renders it. */
export function measureOverlay(
  selection: SelectionState,
  node: MeasureNode,
  remote: Overlay['remote'],
  richtext: RichtextOverlay,
): Overlay {
  const measure = measuredOnce(node)
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure(hovered)
  return {
    hover: hover && rendered(hover) ? hover : null,
    selection: selection.nodeIds.map(measure),
    remote,
    ...richtext,
  }
}
