import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { OverlayRect } from '@rblocks/core/internal/editor/store.js'

import { canDropNodes } from '@rblocks/core/cms/document.js'
import { calculateElementRect } from '@rblocks/core/internal/editor/selection.js'
import {
  getCanvasPointTransform,
  getDropInfo,
  iterateNodeElements,
} from '@rblocks/core/internal/editor/utils.js'

import type { NodeDrop, NodeTarget, Point, Rect } from '#protocol'

import { type CanvasValue, clientPointOf } from '#canvas'
import { type NodeHit, nodeHitAt } from '#canvas/node-at-point.js'
import { coreTarget } from '#commands'

type Doc = PageDocument<SchemaRegistry>

type Candidate = { element: HTMLElement; nodeId: string }

function slotEntered(entry: Element, candidate: Element) {
  const slot = entry.closest<HTMLElement>('[data-slot]')
  return slot?.closest('[data-node-id]') === candidate ? slot : null
}

function targetOf(
  nodeId: string,
  position: NodeTarget['position'],
  slot: HTMLElement | null,
): NodeTarget {
  const slotName = position === 'inside' ? slot?.dataset['slot'] : undefined
  return { targetId: slotName ? `${nodeId}:${slotName}` : nodeId, position }
}

function worldRectOf(canvas: CanvasValue, rect: OverlayRect): Rect {
  const { toLocal } = getCanvasPointTransform(canvas.surface)
  const start = toLocal(rect.left, rect.top)
  const end = toLocal(rect.left + rect.width, rect.top + rect.height)
  return {
    x: start.x,
    y: start.y,
    width: end.x - start.x,
    height: end.y - start.y,
  }
}

function rectOf(hit: NodeHit, element: HTMLElement) {
  return element === hit.element
    ? hit.rect
    : calculateElementRect(element, hit.hit.iframe, hit.hit.scale)
}

type Takes = (target: NodeTarget) => boolean

/** Where a node takes the nodes: inside it, beside it (before and after alike), or nowhere. */
function placementAt(takes: Takes, nodeId: string, slot: HTMLElement | null) {
  if (takes(targetOf(nodeId, 'inside', slot))) return 'inside'
  return takes(targetOf(nodeId, 'before', slot)) ? 'beside' : null
}

function insideRect(hit: NodeHit, rect: OverlayRect, slot: HTMLElement | null) {
  return slot ? rectOf(hit, slot) : rect
}

function candidateDrop(
  takes: Takes,
  client: Point,
  hit: NodeHit,
  { element, nodeId }: Candidate,
  entry: Element,
) {
  const slot = slotEntered(entry, element)
  const placement = placementAt(takes, nodeId, slot)
  if (!placement) return null
  const rect = rectOf(hit, element)
  const { position, direction } = getDropInfo(
    client.x,
    client.y,
    element,
    rect,
    placement === 'inside',
  )
  const target = targetOf(nodeId, position, slot)
  if (position === 'inside') {
    return { target, rect: insideRect(hit, rect, slot), direction }
  }
  return takes(target) ? { target, rect, direction } : null
}

function innermostDrop(
  doc: Doc,
  nodeIds: readonly string[],
  client: Point,
  hit: NodeHit,
) {
  const candidates = [...iterateNodeElements(hit.hit.target, doc.ydoc.guid)]
  const dragged = new Set(nodeIds)
  if (candidates.some(({ nodeId }) => dragged.has(nodeId))) return null
  const takes: Takes = (target) =>
    canDropNodes(doc, nodeIds, coreTarget(target))
  let entry: Element = hit.hit.target
  for (const candidate of candidates) {
    const drop = candidateDrop(takes, client, hit, candidate, entry)
    if (drop) return drop
    entry = candidate.element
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
  const hit = nodeHitAt(canvas.surface, doc, client)
  const drop = hit && innermostDrop(doc, nodeIds, client, hit)
  return drop
    ? {
        target: drop.target,
        frameId: hit.iframeId,
        rect: worldRectOf(canvas, drop.rect),
        direction: drop.direction,
      }
    : null
}
