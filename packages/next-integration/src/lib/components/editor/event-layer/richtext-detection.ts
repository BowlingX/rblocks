import type { RefObject } from 'react';
import type { RegisteredIframe } from '../store';
import { getElementRect, getScale } from '../utils';

// =============================================================================
// RICHTEXT DETECTION HELPER
// =============================================================================

export interface RichTextAtPointResult {
  iframeId: string;
  nodeId: string;
  fieldPath: string;
  /** Bounding rect in screen coordinates (scaled) */
  screenRect: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

/**
 * Checks if a point is inside a rect.
 */
export function isPointInRect(
  x: number,
  y: number,
  rect: { top: number; left: number; width: number; height: number },
): boolean {
  return (
    x >= rect.left &&
    x <= rect.left + rect.width &&
    y >= rect.top &&
    y <= rect.top + rect.height
  );
}

/**
 * Finds a richtext field element at the given screen coordinates.
 * Handles display:contents elements by checking bounding rects.
 * Returns null if no richtext field is found at that point.
 */
export function getRichTextAtPoint(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: Map<string, RegisteredIframe>,
  iframeId: string,
  screenX: number,
  screenY: number,
): RichTextAtPointResult | null {
  const iframe = iframes.get(iframeId);
  const iframeDoc = iframe?.iframeRef.current?.contentWindow?.document;
  const iframeRect = iframe?.iframeRef.current?.getBoundingClientRect();

  if (!iframeDoc || !iframeRect) return null;

  const scale = getScale(transformedElementRef);
  const iframeLocalX = (screenX - iframeRect.left) / scale;
  const iframeLocalY = (screenY - iframeRect.top) / scale;

  // First try: check if elementFromPoint gives us a richtext element
  const elementAtPoint = iframeDoc.elementFromPoint(iframeLocalX, iframeLocalY);
  let richTextElement = elementAtPoint?.closest('[data-richtext-field]');

  // Find the containing node element
  const nodeElement =
    richTextElement?.closest('[data-node-id]') ??
    elementAtPoint?.closest('[data-node-id]');

  // Second try: if richtext not found directly, check richtext fields within the node
  // This handles display:contents elements where clicks in margin areas miss the element
  if (!richTextElement && nodeElement) {
    const nodeRichTextElements = nodeElement.querySelectorAll(
      '[data-richtext-field]',
    );

    for (const el of nodeRichTextElements) {
      const rect = getElementRect(el);
      if (isPointInRect(iframeLocalX, iframeLocalY, rect)) {
        richTextElement = el;
        break;
      }
    }
  }

  if (!richTextElement || !nodeElement) return null;
  const nodeId = nodeElement?.getAttribute('data-node-id');
  const fieldPath = richTextElement.getAttribute('data-richtext-field');

  if (!nodeId || !fieldPath) return null;

  const localRect = getElementRect(richTextElement);

  return {
    iframeId,
    nodeId,
    fieldPath,
    screenRect: {
      top: iframeRect.top + localRect.top * scale,
      left: iframeRect.left + localRect.left * scale,
      width: localRect.width * scale,
      height: localRect.height * scale,
    },
  };
}
