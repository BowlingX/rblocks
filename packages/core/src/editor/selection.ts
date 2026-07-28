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
 * Calculate screen rect for an element in an iframe
 */
export function calculateElementRect(
  element: Element,
  iframe: HTMLIFrameElement,
  scale: number,
): OverlayRect {
  const iframeRect = iframe.getBoundingClientRect()
  const elementRect = getElementRect(element)

  return {
    top: iframeRect.top + elementRect.top * scale,
    left: iframeRect.left + elementRect.left * scale,
    width: elementRect.width * scale,
    height: elementRect.height * scale,
  }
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
