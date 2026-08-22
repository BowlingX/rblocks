import type { RefObject } from 'react'

import { getRenderedScale } from '#ui/canvas'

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

export function getScale(transformedElementRef: RefObject<HTMLElement | null>) {
  return getRenderedScale(transformedElementRef.current)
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
  const iframeRect = iframe.getBoundingClientRect()
  return {
    top: iframeRect.top + rect.top * scale,
    left: iframeRect.left + rect.left * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  }
}

type IframeMap = Map<
  string,
  { id: string; iframeRef: RefObject<HTMLIFrameElement | null> }
>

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
}

interface IframeHitContext extends CanvasPointTransform {
  clientX: number
  clientY: number
  localX: number
  localY: number
}

const identityToLocal = (x: number, y: number) => ({ x, y })

export function getCanvasPointTransform(
  transformedElementRef: RefObject<HTMLElement | null>,
): CanvasPointTransform {
  const transformed = transformedElementRef.current
  if (!transformed) {
    return { scale: 1, toLocal: identityToLocal }
  }

  const rect = transformed.getBoundingClientRect()
  const scale = getRenderedScale(transformed, rect)
  return {
    scale,
    toLocal: (x: number, y: number) => ({
      x: (x - rect.left) / scale,
      y: (y - rect.top) / scale,
    }),
  }
}

function isPointOutsideRect(rect: DOMRect, x: number, y: number) {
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
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: IframeMap,
  clientX: number,
  clientY: number,
): Generator<IframeHit> {
  const transform = getCanvasPointTransform(transformedElementRef)
  const localCoords = transform.toLocal(clientX, clientY)
  const context: IframeHitContext = {
    ...transform,
    clientX,
    clientY,
    localX: localCoords.x,
    localY: localCoords.y,
  }

  for (const { id, iframeRef } of iframes.values()) {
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
  transformedElementRef: RefObject<HTMLElement | null>,
  iframe: HTMLIFrameElement,
  selector: string,
) {
  const element = iframe.contentDocument?.querySelector<HTMLElement>(selector)
  if (!element) return null

  return {
    element,
    rect: toScreenRect(
      getElementRect(element),
      iframe,
      getScale(transformedElementRef),
    ),
  }
}

function getSymbolSelector(currentDocId?: string) {
  return currentDocId
    ? `[data-symbol-ref][data-doc-id="${currentDocId}"]`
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

export function getElementAtPoint(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: IframeMap,
  clientX: number,
  clientY: number,
  currentDocId?: string,
) {
  for (const hit of iterateIframeHitsAtPoint(
    transformedElementRef,
    iframes,
    clientX,
    clientY,
  )) {
    const { iframeId, iframe, iframeRect, iframeX, iframeY, scale } = hit
    const iframeWidth = iframeRect.width / scale
    const iframeHeight = iframeRect.height / scale

    if (
      iframeX < 0 ||
      iframeY < 0 ||
      iframeX > iframeWidth ||
      iframeY > iframeHeight
    ) {
      continue
    }

    const element = iframe.contentWindow!.document.elementFromPoint(
      iframeX,
      iframeY,
    )
    if (!element) continue

    const resolved = resolveNodeElement(
      element,
      getSymbolSelector(currentDocId),
    )
    if (!resolved) continue

    const { nodeElement, symbolBoundary } = resolved
    const nodeId = nodeElement.dataset['nodeId']
    if (!nodeId) continue

    const elementRectInIframe = getElementRect(nodeElement)

    const screenRect: OverlayRect = {
      top: iframeRect.top + elementRectInIframe.top * scale,
      left: iframeRect.left + elementRectInIframe.left * scale,
      width: elementRectInIframe.width * scale,
      height: elementRectInIframe.height * scale,
    }

    return {
      iframeId,
      element: nodeElement,
      nodeId,
      docId: nodeElement.dataset['docId'],
      symbolRefId: symbolBoundary?.dataset['symbolRef'] ?? null,
      rect: screenRect,
      isSymbol: !!symbolBoundary,
      hit: {
        iframeId,
        iframe,
        iframeRect,
        iframeX,
        iframeY,
        scale,
        target: element,
      } satisfies ElementHit,
    }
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

function getContainerFlowDirection(element: Element): LayoutDirection | null {
  const view = element.ownerDocument.defaultView
  if (!view) return null

  let ancestor = element.parentElement
  while (ancestor && view.getComputedStyle(ancestor).display === 'contents') {
    ancestor = ancestor.parentElement
  }
  if (!ancestor) return null

  const style = view.getComputedStyle(ancestor)
  if (!style.display.includes('flex')) return null
  return style.flexDirection.startsWith('row') ? 'horizontal' : 'vertical'
}

export function getSiblingDirection(element: Element): LayoutDirection {
  const rect = getElementRect(element)

  const prevSibling = findCMSNodeSibling(element, 'previous')
  if (prevSibling) {
    const prevRect = getElementRect(prevSibling)
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, prevRect.bottom) - Math.max(rect.top, prevRect.top),
    )
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, prevRect.right) - Math.max(rect.left, prevRect.left),
    )

    if (
      verticalOverlap > Math.min(rect.height, prevRect.height) * 0.5 &&
      prevRect.right <= rect.left + 5
    ) {
      return 'horizontal'
    }
    if (
      horizontalOverlap > Math.min(rect.width, prevRect.width) * 0.5 &&
      prevRect.bottom <= rect.top + 5
    ) {
      return 'vertical'
    }
  }

  const nextSibling = findCMSNodeSibling(element, 'next')
  if (nextSibling) {
    const nextRect = getElementRect(nextSibling)
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, nextRect.bottom) - Math.max(rect.top, nextRect.top),
    )
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, nextRect.right) - Math.max(rect.left, nextRect.left),
    )

    if (
      verticalOverlap > Math.min(rect.height, nextRect.height) * 0.5 &&
      rect.right <= nextRect.left + 5
    ) {
      return 'horizontal'
    }
    if (
      horizontalOverlap > Math.min(rect.width, nextRect.width) * 0.5 &&
      rect.bottom <= nextRect.top + 5
    ) {
      return 'vertical'
    }
  }

  return getContainerFlowDirection(element) ?? 'vertical'
}

export const DROP_EDGE_RATIO = 0.3

export function getDropInfo(
  clientX: number,
  clientY: number,
  element: Element,
  rect: OverlayRect,
  acceptsChildren: boolean,
): { position: DropPosition; direction: LayoutDirection } {
  const direction = getSiblingDirection(element)

  if (direction === 'horizontal') {
    const relativeX = clientX - rect.left
    const threshold = rect.width * DROP_EDGE_RATIO

    if (acceptsChildren) {
      if (relativeX < threshold) return { position: 'before', direction }
      if (relativeX > rect.width - threshold)
        return { position: 'after', direction }
      return { position: 'inside', direction }
    }

    return {
      position: relativeX < rect.width / 2 ? 'before' : 'after',
      direction,
    }
  }

  const relativeY = clientY - rect.top
  const threshold = rect.height * DROP_EDGE_RATIO

  if (acceptsChildren) {
    if (relativeY < threshold) return { position: 'before', direction }
    if (relativeY > rect.height - threshold)
      return { position: 'after', direction }
    return { position: 'inside', direction }
  }

  return {
    position: relativeY < rect.height / 2 ? 'before' : 'after',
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
    `[data-node-id="${nodeId}"]`,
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

/**
 * Schedules a callback after the next animation frame.
 * Returns a cancel function.
 */
export function scheduleAfterDomUpdate(callback: () => void) {
  const id = requestAnimationFrame(callback)
  return () => cancelAnimationFrame(id)
}
