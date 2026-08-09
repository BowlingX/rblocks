import type { RefObject } from 'react'

import type { OverlayRect, RegisteredIframe } from './store.js'

import { getElementRect, getScale } from './utils.js'

export interface SelectionInfo {
  iframeId: string
  nodeId: string
  rect: OverlayRect
  element: Element
  isSymbol: boolean
  parent: {
    nodeId: string
    rect: OverlayRect
    element: Element
  } | null
}

/**
 * Convert an iframe-local rect to a screen rect, accounting for canvas scale
 */
export function toScreenRect(
  rect: DOMRect,
  iframe: HTMLIFrameElement,
  scale: number,
): OverlayRect {
  const iframeRect = iframe.getBoundingClientRect()
  return {
    top: iframeRect.top + rect.top * scale,
    left: iframeRect.left + rect.left * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  }
}

/**
 * Calculate screen rect for an element in an iframe
 */
export function calculateElementRect(
  element: Element,
  iframe: HTMLIFrameElement,
  scale: number,
): OverlayRect {
  return toScreenRect(getElementRect(element), iframe, scale)
}

/**
 * Get selection info for a node
 */
export function getSelectionInfo(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: Map<string, RegisteredIframe>,
  iframeId: string,
  nodeId: string,
): SelectionInfo | null {
  const iframe = iframes.get(iframeId)
  if (
    !iframe?.iframeRef.current?.contentWindow ||
    !transformedElementRef.current
  )
    return null

  const element =
    iframe.iframeRef.current.contentWindow.document.querySelector<HTMLElement>(
      `[data-node-id="${nodeId}"]`,
    )
  if (!element) return null

  const scale = getScale(transformedElementRef)
  const rect = calculateElementRect(element, iframe.iframeRef.current, scale)

  // Find parent node using closest (skip current element by starting from parent)
  const parentElement =
    element.parentElement?.closest<HTMLElement>('[data-node-id]')
  const parentNodeId = parentElement?.dataset['nodeId']
  const parent =
    parentElement && parentNodeId
      ? {
          nodeId: parentNodeId,
          element: parentElement,
          rect: calculateElementRect(
            parentElement,
            iframe.iframeRef.current,
            scale,
          ),
        }
      : null

  return {
    iframeId,
    nodeId,
    rect,
    element,
    isSymbol: 'symbolRef' in element.dataset,
    parent,
  }
}
