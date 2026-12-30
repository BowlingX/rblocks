import { getRenderedScale } from '#ui/canvas/geometry.js'
import { attributeSelector } from '#utils/attribute-selector'

import type { FrameSurface } from './frame-surface.js'
import type { DropPosition, LayoutDirection, OverlayRect } from './store.js'

export function unionRects(a: DOMRect | null, b: DOMRect): DOMRect {
  if (!a) return b
  const left = Math.min(a.left, b.left)
  const top = Math.min(a.top, b.top)
  const right = Math.max(a.right, b.right)
  const bottom = Math.max(a.bottom, b.bottom)
  return new DOMRect(left, top, right - left, bottom - top)
}

/**
 * Gets the bounding rect of an element, handling `display: contents` elements
 * by calculating the combined rect of all children.
 */
export function getElementRect(element: Element) {
  const rect = element.getBoundingClientRect()

  if (rect.width > 0 && rect.height > 0) {
    return rect
  }

  let union: DOMRect | null = null
  for (const child of element.children) {
    const childRect = getElementRect(child)
    if (childRect.width === 0 && childRect.height === 0) continue
    union = unionRects(union, childRect)
  }

  return union ?? rect
}

export function getScale({ transformedElementRef }: FrameSurface) {
  return getRenderedScale(transformedElementRef?.current ?? null)
}

export function isCanvasOverlayElement(element: Element) {
  return element.closest('[data-canvas-overlay]') != null
}

/**
 * Convert an iframe-local rect to a screen rect, accounting for canvas scale
 */
export function toScreenRect(
  rect: DOMRect,
  iframe: HTMLIFrameElement,
  scale: number,
) {
  return projectIframeRect(rect, iframe.getBoundingClientRect(), scale)
}

function projectIframeRect(rect: DOMRect, iframeRect: DOMRect, scale: number) {
  return {
    top: iframeRect.top + rect.top * scale,
    left: iframeRect.left + rect.left * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  }
}

type IframeMap = FrameSurface['iframes']

export interface IframeHit {
  iframeId: string
  iframe: HTMLIFrameElement
  iframeRect: DOMRect
  iframeX: number
  iframeY: number
  scale: number
}

export interface ElementHit extends IframeHit {
  target: Element
}

interface CanvasPointTransform {
  scale: number
  toLocal: (x: number, y: number) => { x: number; y: number }
  toClient: (x: number, y: number) => { x: number; y: number }
}

interface IframeHitContext extends CanvasPointTransform {
  clientX: number
  clientY: number
  localX: number
  localY: number
}

const unscaled = (x: number, y: number) => ({ x, y })

export function getCanvasPointTransform({
  transformedElementRef,
}: FrameSurface): CanvasPointTransform {
  const transformed = transformedElementRef?.current
  if (!transformed) {
    return { scale: 1, toLocal: unscaled, toClient: unscaled }
  }

  const rect = transformed.getBoundingClientRect()
  const scale = getRenderedScale(transformed, rect)
  return {
    scale,
    toLocal: (x: number, y: number) => ({
      x: (x - rect.left) / scale,
      y: (y - rect.top) / scale,
    }),
    toClient: (x: number, y: number) => ({
      x: rect.left + x * scale,
      y: rect.top + y * scale,
    }),
  }
}

function isPointOutsideRect(
  rect: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>,
  x: number,
  y: number,
) {
  return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom
}

function resolveIframeHit(
  context: IframeHitContext,
  id: string,
  iframe: HTMLIFrameElement | null,
): IframeHit | null {
  if (!iframe?.contentWindow) return null

  const iframeRect = iframe.getBoundingClientRect()
  if (isPointOutsideRect(iframeRect, context.clientX, context.clientY)) {
    return null
  }

  const iframeLocalPos = context.toLocal(iframeRect.left, iframeRect.top)
  return {
    iframeId: id,
    iframe,
    iframeRect,
    iframeX: context.localX - iframeLocalPos.x,
    iframeY: context.localY - iframeLocalPos.y,
    scale: context.scale,
  }
}

function* iterateIframeHitsAtPoint(
  surface: FrameSurface,
  clientX: number,
  clientY: number,
): Generator<IframeHit> {
  const transform = getCanvasPointTransform(surface)
  const localCoords = transform.toLocal(clientX, clientY)
  const context: IframeHitContext = {
    ...transform,
    clientX,
    clientY,
    localX: localCoords.x,
    localY: localCoords.y,
  }

  for (const { id, iframeRef } of surface.iframes.values()) {
    const hit = resolveIframeHit(context, id, iframeRef.current)
    if (hit) yield hit
  }
}

function distanceToRect(rect: DOMRect, x: number, y: number) {
  const dx = Math.max(rect.left - x, x - rect.right, 0)
  const dy = Math.max(rect.top - y, y - rect.bottom, 0)
  return dx * dx + dy * dy
}

export function getNearestIframeEntry(
  iframes: IframeMap,
  clientX: number,
  clientY: number,
) {
  let nearest: { iframeId: string; iframe: HTMLIFrameElement } | null = null
  let nearestDistance = Infinity

  for (const { id, iframeRef } of iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe?.contentWindow) continue

    const distance = distanceToRect(
      iframe.getBoundingClientRect(),
      clientX,
      clientY,
    )
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearest = { iframeId: id, iframe }
    }
  }

  return nearest
}

export function getIframeElementScreenRect(
  surface: FrameSurface,
  iframe: HTMLIFrameElement,
  selector: string,
) {
  const element = iframe.contentDocument?.querySelector<HTMLElement>(selector)
  if (!element) return null

  return {
    element,
    rect: toScreenRect(getElementRect(element), iframe, getScale(surface)),
  }
}

function getSymbolSelector(currentDocId?: string) {
  return currentDocId
    ? `[data-symbol-ref]${attributeSelector('data-doc-id', currentDocId)}`
    : '[data-symbol-ref]'
}

function resolveNodeElement(element: Element, symbolSelector: string) {
  const nodeElement = element.closest<HTMLElement>('[data-node-id]')
  if (!nodeElement) return null

  const symbolBoundary = nodeElement.closest<HTMLElement>(symbolSelector)
  return { nodeElement: symbolBoundary ?? nodeElement, symbolBoundary }
}

export function* iterateNodeElements(start: Element, currentDocId?: string) {
  const symbolSelector = getSymbolSelector(currentDocId)
  let current: Element | null = start

  while (current) {
    const resolved = resolveNodeElement(current, symbolSelector)
    if (!resolved) return
    const { nodeElement } = resolved
    const nodeId = nodeElement.dataset['nodeId']
    if (nodeId) yield { element: nodeElement, nodeId }
    current = nodeElement.parentElement
  }
}

function resolveNodeAtHit(hit: IframeHit, symbolSelector: string) {
  const { iframe, iframeRect, iframeX, iframeY, scale } = hit
  const viewport = {
    left: 0,
    top: 0,
    right: iframeRect.width / scale,
    bottom: iframeRect.height / scale,
  }
  if (isPointOutsideRect(viewport, iframeX, iframeY)) return null

  const target = iframe.contentWindow!.document.elementFromPoint(
    iframeX,
    iframeY,
  )
  if (!target) return null
  const resolved = resolveNodeElement(target, symbolSelector)
  const nodeId = resolved?.nodeElement.dataset['nodeId']
  if (!resolved || !nodeId) return null

  const { nodeElement, symbolBoundary } = resolved
  return {
    iframeId: hit.iframeId,
    element: nodeElement,
    nodeId,
    docId: nodeElement.dataset['docId'],
    symbolRefId: symbolBoundary?.dataset['symbolRef'] ?? null,
    rect: projectIframeRect(getElementRect(nodeElement), iframeRect, scale),
    isSymbol: !!symbolBoundary,
    hit: { ...hit, target } satisfies ElementHit,
  }
}

/** The node under a screen point, across every canvas frame; null until the canvas mounts. */
export function getElementAtPoint(
  surface: FrameSurface,
  clientX: number,
  clientY: number,
  currentDocId?: string,
) {
  if (!surface.transformedElementRef) return null
  const symbolSelector = getSymbolSelector(currentDocId)
  for (const hit of iterateIframeHitsAtPoint(surface, clientX, clientY)) {
    const result = resolveNodeAtHit(hit, symbolSelector)
    if (result) return result
  }

  return null
}

function findCMSNodeSibling(element: Element, direction: 'previous' | 'next') {
  let sibling =
    direction === 'previous'
      ? element.previousElementSibling
      : element.nextElementSibling

  while (sibling) {
    const dataset = (sibling as { dataset?: DOMStringMap }).dataset
    if (dataset && Object.hasOwn(dataset, 'nodeId')) {
      return sibling
    }
    sibling =
      direction === 'previous'
        ? sibling.previousElementSibling
        : sibling.nextElementSibling
  }

  return null
}

function getContainerStyle({
  parentElement,
}: Element): CSSStyleDeclaration | null {
  if (!parentElement) return null
  const style =
    parentElement.ownerDocument.defaultView?.getComputedStyle(parentElement)
  return style?.display === 'contents'
    ? getContainerStyle(parentElement)
    : (style ?? null)
}

type RowDirection = Exclude<LayoutDirection, 'vertical'>

function getRowDirection(container: CSSStyleDeclaration | null): RowDirection {
  const isFlipped = container?.flexDirection === 'row-reverse'
  const isRightToLeft = container?.direction === 'rtl'
  return isFlipped === isRightToLeft ? 'horizontal' : 'horizontalReverse'
}

function overlapLength(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
) {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB))
}

const TOUCHING = 5

function directionBetween(first: DOMRect, second: DOMRect, row: RowDirection) {
  const verticalOverlap = overlapLength(
    first.top,
    first.bottom,
    second.top,
    second.bottom,
  )
  const [left, right] = row === 'horizontal' ? [first, second] : [second, first]
  if (
    verticalOverlap > Math.min(first.height, second.height) * 0.5 &&
    left.right <= right.left + TOUCHING
  ) {
    return row
  }
  const horizontalOverlap = overlapLength(
    first.left,
    first.right,
    second.left,
    second.right,
  )
  if (
    horizontalOverlap > Math.min(first.width, second.width) * 0.5 &&
    first.bottom <= second.top + TOUCHING
  ) {
    return 'vertical'
  }
  return null
}

/** How `element` and its siblings line up, by where they show, else by their container. */
export function getSiblingDirection(element: Element): LayoutDirection {
  const rect = getElementRect(element)
  const container = getContainerStyle(element)
  const row = getRowDirection(container)

  const prevSibling = findCMSNodeSibling(element, 'previous')
  const fromPrevious =
    prevSibling && directionBetween(getElementRect(prevSibling), rect, row)
  if (fromPrevious) return fromPrevious

  const nextSibling = findCMSNodeSibling(element, 'next')
  const fromNext =
    nextSibling && directionBetween(rect, getElementRect(nextSibling), row)
  if (fromNext) return fromNext

  const isRow =
    container?.display.includes('flex') &&
    container.flexDirection.startsWith('row')
  return isRow ? row : 'vertical'
}

export const DROP_EDGE_RATIO = 0.3

function dropPositionAlong(
  offset: number,
  size: number,
  acceptsChildren: boolean,
): DropPosition {
  const edge = acceptsChildren ? size * DROP_EDGE_RATIO : size / 2
  if (offset < edge) return 'before'
  if (!acceptsChildren || offset > size - edge) return 'after'
  return 'inside'
}

/** How far along the flow of the siblings a point lies in `rect`, and how far that goes. */
function alongFlow(
  { x, y }: { x: number; y: number },
  { left, top, width, height }: OverlayRect,
  direction: LayoutDirection,
) {
  if (direction === 'vertical') return [y - top, height] as const
  const fromLeft = x - left
  return [
    direction === 'horizontal' ? fromLeft : width - fromLeft,
    width,
  ] as const
}

export function getDropInfo(
  clientX: number,
  clientY: number,
  element: Element,
  rect: OverlayRect,
  acceptsChildren: boolean,
): { position: DropPosition; direction: LayoutDirection } {
  const direction = getSiblingDirection(element)
  const [offset, size] = alongFlow({ x: clientX, y: clientY }, rect, direction)
  return {
    position: dropPositionAlong(offset, size, acceptsChildren),
    direction,
  }
}

/**
 * Returns the screen-space center of a node rendered inside an iframe,
 * accounting for the canvas transform.
 */
export function getNodeScreenPosition(
  canvasContentElement: HTMLElement,
  iframe: HTMLIFrameElement,
  nodeId: string,
): { x: number; y: number } | null {
  const node = iframe.contentDocument?.querySelector(
    attributeSelector('data-node-id', nodeId),
  )
  if (!node) return null

  const elementRect = getElementRect(node)
  const iframeRect = iframe.getBoundingClientRect()
  const scale = getRenderedScale(canvasContentElement)

  return {
    x: iframeRect.left + (elementRect.left + elementRect.width / 2) * scale,
    y: iframeRect.top + (elementRect.top + elementRect.height / 2) * scale,
  }
}
