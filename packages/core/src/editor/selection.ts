import type { RefObject } from 'react'

import { attributeSelector } from '#utils/attribute-selector'

import type {
  EditorStore,
  OverlayRect,
  RegisteredIframe,
  SelectedElement,
} from './store.js'

import { getElementRect, getScale, toScreenRect } from './utils.js'

export { toScreenRect }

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
) {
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
) {
  const iframe = iframes.get(iframeId)
  if (
    !iframe?.iframeRef.current?.contentWindow ||
    !transformedElementRef.current
  )
    return null

  const element =
    iframe.iframeRef.current.contentWindow.document.querySelector<HTMLElement>(
      attributeSelector('data-node-id', nodeId),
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

/** Selection of `nodeId` in `iframeId`, measured when the node renders there and rect-less otherwise. */
export function selectionFor(
  state: Pick<EditorStore, 'transformedElementRef' | 'iframes'>,
  iframeId: string,
  nodeId: string,
): SelectedElement {
  const info =
    state.transformedElementRef &&
    getSelectionInfo(
      state.transformedElementRef,
      state.iframes,
      iframeId,
      nodeId,
    )
  return info || { iframeId, nodeId, rect: null, isSymbol: false }
}
