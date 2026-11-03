import type { CanvasValue } from '#canvas'
import type { Overlay, PresenceUser } from '#protocol'

import { cameraOf, nodeFrameRects } from '#canvas'
import { hoveredNodeId, type SelectionState } from '#selection'

type MeasuredCanvas = Pick<CanvasValue, 'frames' | 'surface' | 'store'>

type NodeRects = Overlay['selection'][number]

function rendered(node: NodeRects) {
  return node.rects.length > 0
}

function remoteNodes(
  users: readonly PresenceUser[],
  measure: (nodeId: string) => NodeRects,
) {
  return users.flatMap(({ editing, ...user }) => {
    const nodeIds = new Set(editing.map((target) => target.nodeId))
    const nodes = [...nodeIds]
      .map((nodeId) => measure(nodeId))
      .filter((node) => rendered(node))
    return nodes.length > 0 ? [{ user, nodes }] : []
  })
}

/** What native draws over the canvas, measured now in web view coordinates; hover and remote nodes only while a frame renders them. */
export function measureOverlay(
  canvas: MeasuredCanvas,
  selection: SelectionState,
  users: readonly PresenceUser[],
  label: (nodeId: string) => string,
): Overlay {
  const { transform, cameraSeq } = canvas.store.getState()
  const measure = (nodeId: string) => ({
    nodeId,
    label: label(nodeId),
    rects: nodeFrameRects(canvas, nodeId),
  })
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure(hovered)
  return {
    camera: cameraOf(transform),
    cameraSeq,
    hover: hover && rendered(hover) ? hover : null,
    selection: selection.nodeIds.map(measure),
    remote: remoteNodes(users, measure),
    textFields: [],
    richtext: null,
  }
}
