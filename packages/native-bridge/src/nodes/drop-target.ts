import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { OverlayRect } from '@rblocks/core/internal/editor/store.js'

import { canDropNodes } from '@rblocks/core/cms/document.js'
import { calculateElementRect } from '@rblocks/core/internal/editor/selection.js'
import {
  getDropInfo,
  getElementAtPoint,
  iterateNodeElements,
} from '@rblocks/core/internal/editor/utils.js'

import type { NodeDrop, NodeTarget, Point, Rect } from '#protocol'

import { type CanvasValue, clientPointOf, worldPointOf } from '#canvas'

type Doc = PageDocument<SchemaRegistry>

type PointHit = NonNullable<ReturnType<typeof getElementAtPoint>>

type Position = NodeTarget['position']

function slotEntered(entry: Element, candidate: Element) {
  const slot = entry.closest<HTMLElement>('[data-slot]')
  return slot?.closest('[data-node-id]') === candidate ? slot : null
}

function targetOf(
  nodeId: string,
  position: Position,
  slot: HTMLElement | null,
): NodeTarget {
  const slotName = position === 'inside' ? slot?.dataset['slot'] : undefined
  return { targetId: slotName ? `${nodeId}:${slotName}` : nodeId, position }
}

function takes(doc: Doc, nodeIds: readonly string[], target: NodeTarget) {
  return canDropNodes(doc, nodeIds, {
    nodeId: target.targetId,
    position: target.position,
  })
}

function worldRectOf(canvas: CanvasValue, rect: OverlayRect): Rect {
  const start = worldPointOf(canvas, { x: rect.left, y: rect.top })
  const end = worldPointOf(canvas, {
    x: rect.left + rect.width,
    y: rect.top + rect.height,
  })
  return {
    x: start.x,
    y: start.y,
    width: end.x - start.x,
    height: end.y - start.y,
  }
}

function rectOf(hit: PointHit, element: HTMLElement) {
  return element === hit.element
    ? hit.rect
    : calculateElementRect(element, hit.hit.iframe, hit.hit.scale)
}

function shownRect(hit: PointHit, rect: OverlayRect, slot: HTMLElement | null) {
  return slot ? rectOf(hit, slot) : rect
}

function candidateDrop(
  doc: Doc,
  nodeIds: readonly string[],
  client: Point,
  hit: PointHit,
  candidate: HTMLElement,
  entry: Element,
) {
  const nodeId = candidate.dataset['nodeId']!
  const slot = slotEntered(entry, candidate)
  const rect = rectOf(hit, candidate)
  const { position, direction } = getDropInfo(
    client.x,
    client.y,
    candidate,
    rect,
    takes(doc, nodeIds, targetOf(nodeId, 'inside', slot)),
  )
  const target = targetOf(nodeId, position, slot)
  if (position === 'inside') {
    return { target, rect: shownRect(hit, rect, slot), direction }
  }
  return takes(doc, nodeIds, target) ? { target, rect, direction } : null
}

function innermostDrop(
  doc: Doc,
  nodeIds: readonly string[],
  client: Point,
  hit: PointHit,
) {
  const dragged = new Set(nodeIds)
  let entry: Element = hit.hit.target
  for (const { element, nodeId } of iterateNodeElements(
    hit.hit.target,
    doc.ydoc.guid,
  )) {
    if (dragged.has(nodeId)) return null
    const drop = candidateDrop(doc, nodeIds, client, hit, element, entry)
    if (drop) return drop
    entry = element
  }
  return null
}

/**
 * Where `nodeIds` land when dropped at a point in world coordinates: the
 * innermost node under it that takes them, by the web editor's edge bands;
 * null over a dragged node or where nothing takes them.
 */
export function dropAt(
  canvas: CanvasValue,
  doc: Doc,
  point: Point,
  nodeIds: readonly string[],
): NodeDrop | null {
  const client = clientPointOf(canvas, point)
  const hit = getElementAtPoint(
    canvas.surface,
    client.x,
    client.y,
    doc.ydoc.guid,
  )
  if (!hit) return null
  const drop = innermostDrop(doc, nodeIds, client, hit)
  return drop
    ? {
        target: drop.target,
        frameId: hit.iframeId,
        rect: worldRectOf(canvas, drop.rect),
        direction: drop.direction,
      }
    : null
}
