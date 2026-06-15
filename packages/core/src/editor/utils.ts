import type { RefObject } from 'react'

import { getDomMatrix } from '#math'

import type { DropPosition, LayoutDirection, OverlayRect } from './store.js'

import { EMPTY_ROOT_DROP_SELECTOR } from './empty-canvas-placeholder.constants.js'

/**
 * Gets the bounding rect of an element, handling `display: contents` elements
 * by calculating the combined rect of all children.
 */
export function getElementRect(element: Element) {
  const rect = element.getBoundingClientRect()

  if (rect.width > 0 && rect.height > 0) {
    return rect
  }

  const children = element.children
  if (children.length === 0) {
    return rect
  }

  let top = Number.POSITIVE_INFINITY
  let left = Number.POSITIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY

  for (const child of children) {
    const childRect = getElementRect(child)
    if (childRect.width === 0 && childRect.height === 0) continue

    top = Math.min(top, childRect.top)
    left = Math.min(left, childRect.left)
    bottom = Math.max(bottom, childRect.bottom)
    right = Math.max(right, childRect.right)
  }

  if (!Number.isFinite(top)) {
    return rect
  }

  return new DOMRect(left, top, right - left, bottom - top)
}

export function getInverseMatrix(
  transformedElementRef: RefObject<HTMLElement | null>,
) {
  if (!transformedElementRef.current) return null
  const matrix = getDomMatrix(transformedElementRef.current)
  return matrix.inverse()
}

export function screenToLocal(
  transformedElementRef: RefObject<HTMLElement | null>,
  screenX: number,
  screenY: number,
) {
  const inverseMatrix = getInverseMatrix(transformedElementRef)
  if (!inverseMatrix) return { x: screenX, y: screenY }

  const transformedEl = transformedElementRef.current
  if (!transformedEl) return { x: screenX, y: screenY }

  const parent = transformedEl.parentElement
  if (!parent) return { x: screenX, y: screenY }

  const parentRect = parent.getBoundingClientRect()
  const relativeX = screenX - parentRect.left
  const relativeY = screenY - parentRect.top

  const point = new DOMPoint(relativeX, relativeY)
  const transformedPoint = point.matrixTransform(inverseMatrix)

  return { x: transformedPoint.x, y: transformedPoint.y }
}

export function getScale(transformedElementRef: RefObject<HTMLElement | null>) {
  if (!transformedElementRef.current) return 1
  const matrix = getDomMatrix(transformedElementRef.current)
  return matrix.a
}

type IframeMap = Map<
  string,
  { id: string; iframeRef: RefObject<HTMLIFrameElement | null> }
>

interface IframeHit {
  iframeId: string
  iframe: HTMLIFrameElement
  iframeRect: DOMRect
  iframeX: number
  iframeY: number
  scale: number
}

function* iterateIframeHitsAtPoint(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: IframeMap,
  clientX: number,
  clientY: number,
): Generator<IframeHit> {
  const scale = getScale(transformedElementRef)

  for (const { id, iframeRef } of iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe?.contentWindow) continue

    const iframeRect = iframe.getBoundingClientRect()
    if (
      clientX < iframeRect.left ||
      clientX > iframeRect.right ||
      clientY < iframeRect.top ||
      clientY > iframeRect.bottom
    ) {
      continue
    }

    const localCoords = screenToLocal(transformedElementRef, clientX, clientY)
    const iframeLocalPos = screenToLocal(
      transformedElementRef,
      iframeRect.left,
      iframeRect.top,
    )
    const iframeX = localCoords.x - iframeLocalPos.x
    const iframeY = localCoords.y - iframeLocalPos.y

    yield { iframeId: id, iframe, iframeRect, iframeX, iframeY, scale }
  }
}

/**
 * Detects whether the cursor is over the canvas's empty-root drop placeholder
 * (rendered by `<EmptyCanvasPlaceholder/>` when a document has no root
 * children). Returns the iframe id + element + screen rect, or null. The
 * placeholder is identified by the `data-empty-root-drop` attribute so it
 * stays separate from real CMS nodes (no `data-node-id`, no selection, no
 * before/after positioning).
 */
export function getEmptyRootDropAtPoint(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: IframeMap,
  clientX: number,
  clientY: number,
) {
  for (const hit of iterateIframeHitsAtPoint(
    transformedElementRef,
    iframes,
    clientX,
    clientY,
  )) {
    const element = hit.iframe.contentWindow!.document.elementFromPoint(
      hit.iframeX,
      hit.iframeY,
    )
    if (!element) continue

    const placeholder = element.closest<HTMLElement>(EMPTY_ROOT_DROP_SELECTOR)
    if (!placeholder) continue

    const rectInIframe = getElementRect(placeholder)
    const screenRect: OverlayRect = {
      top: hit.iframeRect.top + rectInIframe.top * hit.scale,
      left: hit.iframeRect.left + rectInIframe.left * hit.scale,
      width: rectInIframe.width * hit.scale,
      height: rectInIframe.height * hit.scale,
    }
    return { iframeId: hit.iframeId, element: placeholder, rect: screenRect }
  }

  return null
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

    // Find the immediate node (used for before/after positioning)
    let nodeElement = element.closest<HTMLElement>('[data-node-id]')
    if (!nodeElement) continue

    // If inside a symbol, walk up to the symbol boundary matching the current doc
    const symbolSelector = currentDocId
      ? `[data-symbol-ref][data-doc-id="${currentDocId}"]`
      : '[data-symbol-ref]'
    const symbolBoundary = nodeElement.closest<HTMLElement>(symbolSelector)
    if (symbolBoundary) {
      nodeElement = symbolBoundary
    }

    const nodeId = nodeElement.dataset['nodeId']
    if (!nodeId) continue

    const slotElement = element.closest<HTMLElement>('[data-slot]')
    let slotOwnerNodeId: string | null = null

    if (slotElement) {
      // Find the node that OWNS this slot (the slot's parent component)
      const slotOwnerElement =
        slotElement.closest<HTMLElement>('[data-node-id]')
      slotOwnerNodeId = slotOwnerElement?.dataset['nodeId'] ?? null
    }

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
      slotElement: slotElement,
      slotOwnerNodeId,
      nodeId,
      docId: nodeElement.dataset['docId'],
      symbolRefId: symbolBoundary?.dataset['symbolRef'] ?? null,
      rect: screenRect,
      isSymbol: !!symbolBoundary,
    }
  }

  return null
}

/**
 * Find the next/previous CMS node sibling (skipping non-CMS DOM elements)
 */
function findCMSNodeSibling(element: Element, direction: 'previous' | 'next') {
  let sibling =
    direction === 'previous'
      ? element.previousElementSibling
      : element.nextElementSibling

  while (sibling) {
    // Only consider elements with data-node-id (actual CMS nodes)
    if (
      sibling instanceof HTMLElement &&
      Object.hasOwn(sibling.dataset, 'nodeId')
    ) {
      return sibling
    }
    sibling =
      direction === 'previous'
        ? sibling.previousElementSibling
        : sibling.nextElementSibling
  }

  return null
}

export function getSiblingDirection(element: Element): LayoutDirection {
  const rect = getElementRect(element)

  const prevSibling = findCMSNodeSibling(element, 'previous')
  if (prevSibling) {
    const prevRect = prevSibling.getBoundingClientRect()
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
    const nextRect = nextSibling.getBoundingClientRect()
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

  return 'vertical'
}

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
    const threshold = rect.width * 0.3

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
  const threshold = rect.height * 0.3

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
  const scale = getDomMatrix(canvasContentElement).a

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
