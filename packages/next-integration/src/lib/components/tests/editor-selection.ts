import type { RefObject } from 'react';
import type { OverlayRect, RegisteredIframe } from './editor-store';
import { getScale } from './editor-utils';

// =============================================================================
// SELECTION INFO (includes parent information)
// =============================================================================

export interface SelectionInfo {
  iframeId: string;
  nodeId: string;
  rect: OverlayRect;
  element: Element;
  parent: {
    nodeId: string;
    rect: OverlayRect;
    element: Element;
  } | null;
}

// =============================================================================
// SELECTION UTILITIES
// =============================================================================

/**
 * Calculate screen rect for an element in an iframe
 */
function calculateElementRect(
  element: Element,
  iframe: HTMLIFrameElement,
  scale: number,
): OverlayRect {
  const iframeRect = iframe.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();

  return {
    top: iframeRect.top + elementRect.top * scale,
    left: iframeRect.left + elementRect.left * scale,
    width: elementRect.width * scale,
    height: elementRect.height * scale,
  };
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
  const iframe = iframes.get(iframeId);
  if (
    !iframe?.iframeRef.current?.contentWindow ||
    !transformedElementRef.current
  )
    return null;

  const element = iframe.iframeRef.current.contentWindow.document.querySelector(
    `[data-node-id="${nodeId}"]`,
  );
  if (!element) return null;

  const scale = getScale(transformedElementRef);
  const rect = calculateElementRect(element, iframe.iframeRef.current, scale);

  // Find parent node using closest (skip current element by starting from parent)
  const parentElement = element.parentElement?.closest('[data-node-id]');
  const parentNodeId = parentElement?.getAttribute('data-node-id');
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
      : null;

  return {
    iframeId,
    nodeId,
    rect,
    element,
    parent,
  };
}
