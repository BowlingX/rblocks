import type { CanvasValue } from '#canvas'
import type { Overlay } from '#protocol'

import { cameraOf, nodeFrameRects } from '#canvas'
import { hoveredNodeId, type SelectionState } from '#selection'

type MeasuredCanvas = Pick<CanvasValue, 'frames' | 'surface' | 'store'>

/** What native draws over the canvas, measured now in web view coordinates; hover only while a frame renders the node. */
export function measureOverlay(
  canvas: MeasuredCanvas,
  selection: SelectionState,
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
    hover: hover && hover.rects.length > 0 ? hover : null,
    selection: selection.nodeIds.map(measure),
    remote: [],
    textFields: [],
    richtext: null,
  }
}
