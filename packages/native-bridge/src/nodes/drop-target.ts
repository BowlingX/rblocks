import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { OverlayRect } from '@rblocks/core/internal/editor/store.js'

import { canDropNodes } from '@rblocks/core/cms/document.js'
import { calculateElementRect } from '@rblocks/core/internal/editor/selection.js'
import {
  getDropInfo,
  getIframeElementScreenRect,
  getNearestIframeEntry,
  getSiblingDirection,
  iterateNodeElements,
} from '@rblocks/core/internal/editor/utils.js'
import { attributeSelector } from '@rblocks/core/internal/utils/attribute-selector/index.js'

import type {
  InsertContent,
  NodeDrop,
  NodeTarget,
  Point,
  Rect,
} from '#protocol'

import { type CanvasValue, clientPointOf, worldPointOf } from '#canvas'
import { type NodeHit, nodeHitAt } from '#canvas/node-at-point.js'
import { coreTarget, insertRule, ROOT_TARGET } from '#commands'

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
  takes: Takes,
  dragged: ReadonlySet<string>,
  client: Point,
  hit: NodeHit,
) {
  const candidates = [...iterateNodeElements(hit.hit.target, doc.ydoc.guid)]
  if (candidates.some(({ nodeId }) => dragged.has(nodeId))) return null
  let entry: Element = hit.hit.target
  for (const candidate of candidates) {
    const drop = candidateDrop(takes, client, hit, candidate, entry)
    if (drop) return drop
    entry = candidate.element
  }
  return null
}

/** The innermost node under a point in the page's client coordinates that `takes` a drop, by the web editor's edge bands; null over a `dragged` node. */
function nodeDrop(
  canvas: CanvasValue,
  doc: Doc,
  client: Point,
  takes: Takes,
  dragged: ReadonlySet<string>,
): NodeDrop | null {
  const hit = nodeHitAt(canvas.surface, doc, client)
  const drop = hit && innermostDrop(doc, takes, dragged, client, hit)
  return drop
    ? {
        target: drop.target,
        frameId: hit.iframeId,
        rect: worldRectOf(canvas, drop.rect),
        direction: drop.direction,
      }
    : null
}

/** The end of the document root as a target: after its `last` component, or inside the empty root. */
function rootTarget(last: string | undefined): NodeTarget {
  return last === undefined
    ? ROOT_TARGET
    : { targetId: last, position: 'after' }
}

/** Where the root's end shows in a frame, in the page's client coordinates: its `last` component with the direction of its siblings, or the whole frame for the empty root; null for a component the frame doesn't show. */
function rootEnd(
  surface: CanvasValue['surface'],
  iframe: HTMLIFrameElement,
  last: string | undefined,
) {
  if (last === undefined) {
    const rect: OverlayRect = iframe.getBoundingClientRect()
    return { rect, direction: 'vertical' as const }
  }
  const selector = attributeSelector('data-node-id', last)
  const shown = getIframeElementScreenRect(surface, iframe, selector)
  return (
    shown && {
      rect: shown.rect,
      direction: getSiblingDirection(shown.element),
    }
  )
}

/** The end of the document root in the frame nearest to a point in the page's client coordinates; null where the root's end doesn't `take` a drop. Mirrors core's resolveRootFallback. */
function rootDrop(
  canvas: CanvasValue,
  doc: Doc,
  client: Point,
  takes: Takes,
): NodeDrop | null {
  const { surface } = canvas
  const last = doc.getChildren('root').at(-1)
  const target = rootTarget(last)
  const frame =
    takes(target) && getNearestIframeEntry(surface.iframes, client.x, client.y)
  if (!frame) return null
  const end = rootEnd(surface, frame.iframe, last)
  return (
    end && {
      target,
      frameId: frame.iframeId,
      rect: worldRectOf(canvas, end.rect),
      direction: end.direction,
    }
  )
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
  return nodeDrop(
    canvas,
    doc,
    clientPointOf(canvas, point),
    (target) => canDropNodes(doc, nodeIds, coreTarget(target)),
    new Set(nodeIds),
  )
}

/**
 * Where new `content` lands when dropped at a point in world coordinates: where {@link dropAt} lands a node, and off every node that
 * takes it at the end of the document root; null where nothing takes it.
 */
export function insertAt(
  canvas: CanvasValue,
  doc: Doc,
  point: Point,
  content: InsertContent,
): NodeDrop | null {
  const client = clientPointOf(canvas, point)
  const takes = insertRule(doc, content)
  return (
    nodeDrop(canvas, doc, client, takes, new Set()) ??
    rootDrop(canvas, doc, client, takes)
  )
}
