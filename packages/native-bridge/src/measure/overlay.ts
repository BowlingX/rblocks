import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { Overlay } from '#protocol'

import { cameraOf, type CanvasState, viewRect } from '#canvas'
import { type RichtextOverlay } from '#richtext'
import { hoveredNodeId, type SelectionState } from '#selection'

type NodeRects = Overlay['selection'][number]

type FrameRect = NodeRects['rects'][number]

/** Measures a node in CSS pixels of the page. */
export type MeasureNode = (nodeId: string) => NodeRects

function rendered(node: NodeRects) {
  return node.rects.length > 0
}

function measuredOnce(measure: MeasureNode): MeasureNode {
  const nodes = new Map<string, NodeRects>()
  return (nodeId) => getOrCreate(nodes, nodeId, () => measure(nodeId))
}

function inView<T extends { rects: readonly FrameRect[] }>(
  shown: T,
  pageScale: number,
): T {
  return {
    ...shown,
    rects: shown.rects.map(({ frameId, rect }) => ({
      frameId,
      rect: viewRect(rect, pageScale),
    })),
  }
}

function richtextInView(
  { textFields, richtext }: RichtextOverlay,
  pageScale: number,
): RichtextOverlay {
  return {
    textFields: textFields.map((hint) => ({
      ...hint,
      rect: viewRect(hint.rect, pageScale),
    })),
    richtext: richtext && {
      ...richtext,
      field: viewRect(richtext.field, pageScale),
      selection: viewRect(richtext.selection, pageScale),
    },
  }
}

/** What native draws over the canvas under the canvas camera in web view coordinates, from what was measured in CSS pixels, each node measured once; hover only while a frame renders it. */
export function measureOverlay(
  {
    transform,
    pageScale,
    cameraSeq,
  }: Pick<CanvasState, 'transform' | 'pageScale' | 'cameraSeq'>,
  selection: SelectionState,
  node: MeasureNode,
  remote: Overlay['remote'],
  richtext: RichtextOverlay,
): Overlay {
  const measure = measuredOnce(node)
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure(hovered)
  return {
    camera: cameraOf(transform, pageScale),
    cameraSeq,
    hover: hover && rendered(hover) ? inView(hover, pageScale) : null,
    selection: selection.nodeIds.map((nodeId) =>
      inView(measure(nodeId), pageScale),
    ),
    remote: remote.map((target) => inView(target, pageScale)),
    ...richtextInView(richtext, pageScale),
  }
}
