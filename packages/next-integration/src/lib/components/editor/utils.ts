import type { RefObject } from 'react';
import { getDomMatrix } from '@/lib/math/transform';
import type {
  DropPosition,
  ElementAtPointResult,
  LayoutDirection,
  OverlayRect,
} from './store';

// =============================================================================
// ELEMENT RECT UTILITIES
// =============================================================================

/**
 * Gets the bounding rect of an element, handling `display: contents` elements
 * by calculating the combined rect of all children.
 */
export function getElementRect(element: Element): DOMRect {
  const rect = element.getBoundingClientRect();

  // If element has a valid box, use it directly
  if (rect.width > 0 && rect.height > 0) {
    return rect;
  }

  // For display:contents elements, calculate from children
  const children = element.children;
  if (children.length === 0) {
    return rect;
  }

  let top = Number.POSITIVE_INFINITY;
  let left = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;

  for (const child of children) {
    const childRect = child.getBoundingClientRect();
    if (childRect.width === 0 && childRect.height === 0) continue;

    top = Math.min(top, childRect.top);
    left = Math.min(left, childRect.left);
    bottom = Math.max(bottom, childRect.bottom);
    right = Math.max(right, childRect.right);
  }

  // If no valid children found, return original rect
  if (!Number.isFinite(top)) {
    return rect;
  }

  return new DOMRect(left, top, right - left, bottom - top);
}

// =============================================================================
// TRANSFORM UTILITIES
// =============================================================================

export function getInverseMatrix(
  transformedElementRef: RefObject<HTMLElement | null>,
): DOMMatrix | null {
  if (!transformedElementRef.current) return null;
  const matrix = getDomMatrix(transformedElementRef.current);
  return matrix.inverse();
}

export function screenToLocal(
  transformedElementRef: RefObject<HTMLElement | null>,
  screenX: number,
  screenY: number,
): { x: number; y: number } {
  const inverseMatrix = getInverseMatrix(transformedElementRef);
  if (!inverseMatrix) return { x: screenX, y: screenY };

  const transformedEl = transformedElementRef.current;
  if (!transformedEl) return { x: screenX, y: screenY };

  const parent = transformedEl.parentElement;
  if (!parent) return { x: screenX, y: screenY };

  const parentRect = parent.getBoundingClientRect();
  const relativeX = screenX - parentRect.left;
  const relativeY = screenY - parentRect.top;

  const point = new DOMPoint(relativeX, relativeY);
  const transformedPoint = point.matrixTransform(inverseMatrix);

  return { x: transformedPoint.x, y: transformedPoint.y };
}

export function getScale(
  transformedElementRef: RefObject<HTMLElement | null>,
): number {
  if (!transformedElementRef.current) return 1;
  const matrix = getDomMatrix(transformedElementRef.current);
  return matrix.a;
}

// =============================================================================
// ELEMENT DETECTION
// =============================================================================

export function getElementAtPoint(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: Map<
    string,
    { id: string; iframeRef: RefObject<HTMLIFrameElement | null> }
  >,
  clientX: number,
  clientY: number,
): ElementAtPointResult | null {
  const scale = getScale(transformedElementRef);

  for (const { id, iframeRef } of iframes.values()) {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) continue;

    const iframeRect = iframe.getBoundingClientRect();

    if (
      clientX < iframeRect.left ||
      clientX > iframeRect.right ||
      clientY < iframeRect.top ||
      clientY > iframeRect.bottom
    ) {
      continue;
    }

    const localCoords = screenToLocal(transformedElementRef, clientX, clientY);
    const iframeLocalPos = screenToLocal(
      transformedElementRef,
      iframeRect.left,
      iframeRect.top,
    );

    const iframeX = localCoords.x - iframeLocalPos.x;
    const iframeY = localCoords.y - iframeLocalPos.y;

    const iframeWidth = iframeRect.width / scale;
    const iframeHeight = iframeRect.height / scale;

    if (
      iframeX < 0 ||
      iframeY < 0 ||
      iframeX > iframeWidth ||
      iframeY > iframeHeight
    ) {
      continue;
    }

    const element = iframe.contentWindow.document.elementFromPoint(
      iframeX,
      iframeY,
    );
    if (!element) continue;

    // Find the immediate node (used for before/after positioning)
    const nodeElement = element.closest('[data-node-id]');
    if (!nodeElement) continue;

    const nodeId = nodeElement.getAttribute('data-node-id');
    if (!nodeId) continue;

    // Check if we're inside a slot - find the slot and its owner
    const slotElement = element.closest('[data-slot]');
    let slotOwnerNodeId: string | null = null;

    if (slotElement) {
      // Find the node that OWNS this slot (the slot's parent component)
      const slotOwnerElement = slotElement.closest('[data-node-id]');
      slotOwnerNodeId = slotOwnerElement?.getAttribute('data-node-id') ?? null;
    }

    const elementRectInIframe = nodeElement.getBoundingClientRect();

    const screenRect: OverlayRect = {
      top: iframeRect.top + elementRectInIframe.top * scale,
      left: iframeRect.left + elementRectInIframe.left * scale,
      width: elementRectInIframe.width * scale,
      height: elementRectInIframe.height * scale,
    };

    return {
      iframeId: id,
      element: nodeElement,
      slotElement: slotElement,
      slotOwnerNodeId,
      nodeId,
      rect: screenRect,
    };
  }

  return null;
}

// =============================================================================
// LAYOUT DETECTION
// =============================================================================

/**
 * Find the next/previous CMS node sibling (skipping non-CMS DOM elements)
 */
function findCMSNodeSibling(
  element: Element,
  direction: 'previous' | 'next',
): Element | null {
  let sibling =
    direction === 'previous'
      ? element.previousElementSibling
      : element.nextElementSibling;

  while (sibling) {
    // Only consider elements with data-node-id (actual CMS nodes)
    if (sibling.hasAttribute('data-node-id')) {
      return sibling;
    }
    sibling =
      direction === 'previous'
        ? sibling.previousElementSibling
        : sibling.nextElementSibling;
  }

  return null;
}

export function getSiblingDirection(element: Element): LayoutDirection {
  const rect = element.getBoundingClientRect();

  // Check previous CMS node sibling
  const prevSibling = findCMSNodeSibling(element, 'previous');
  if (prevSibling) {
    const prevRect = prevSibling.getBoundingClientRect();
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, prevRect.bottom) - Math.max(rect.top, prevRect.top),
    );
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, prevRect.right) - Math.max(rect.left, prevRect.left),
    );

    if (
      verticalOverlap > Math.min(rect.height, prevRect.height) * 0.5 &&
      prevRect.right <= rect.left + 5
    ) {
      return 'horizontal';
    }
    if (
      horizontalOverlap > Math.min(rect.width, prevRect.width) * 0.5 &&
      prevRect.bottom <= rect.top + 5
    ) {
      return 'vertical';
    }
  }

  // Check next CMS node sibling
  const nextSibling = findCMSNodeSibling(element, 'next');
  if (nextSibling) {
    const nextRect = nextSibling.getBoundingClientRect();
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, nextRect.bottom) - Math.max(rect.top, nextRect.top),
    );
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, nextRect.right) - Math.max(rect.left, nextRect.left),
    );

    if (
      verticalOverlap > Math.min(rect.height, nextRect.height) * 0.5 &&
      rect.right <= nextRect.left + 5
    ) {
      return 'horizontal';
    }
    if (
      horizontalOverlap > Math.min(rect.width, nextRect.width) * 0.5 &&
      rect.bottom <= nextRect.top + 5
    ) {
      return 'vertical';
    }
  }

  return 'vertical';
}

export function getDropInfo(
  clientX: number,
  clientY: number,
  element: Element,
  rect: OverlayRect,
  acceptsChildren: boolean,
): { position: DropPosition; direction: LayoutDirection } {
  const direction = getSiblingDirection(element);

  if (direction === 'horizontal') {
    const relativeX = clientX - rect.left;
    const threshold = rect.width * 0.3;

    if (acceptsChildren) {
      if (relativeX < threshold) return { position: 'before', direction };
      if (relativeX > rect.width - threshold)
        return { position: 'after', direction };
      return { position: 'inside', direction };
    }

    return {
      position: relativeX < rect.width / 2 ? 'before' : 'after',
      direction,
    };
  }

  const relativeY = clientY - rect.top;
  const threshold = rect.height * 0.3;

  if (acceptsChildren) {
    if (relativeY < threshold) return { position: 'before', direction };
    if (relativeY > rect.height - threshold)
      return { position: 'after', direction };
    return { position: 'inside', direction };
  }

  return {
    position: relativeY < rect.height / 2 ? 'before' : 'after',
    direction,
  };
}

// =============================================================================
// SCHEDULING UTILITIES
// =============================================================================

/**
 * Schedules a callback after the next animation frame.
 * Returns a cancel function.
 */
export function scheduleAfterDomUpdate(callback: () => void): () => void {
  const id = requestAnimationFrame(callback);
  return () => cancelAnimationFrame(id);
}

// =============================================================================
// DRAG PREVIEW
// =============================================================================

/**
 * Creates a simple drag preview showing the component type name.
 * Uses a compact pill-style element instead of cloning the (potentially large) node.
 * Styles are defined in editor-drag-preview.css using the blocks-components layer.
 */
export function createDragPreview(nodeType: string): HTMLElement {
  const container = document.createElement('div');
  container.className = 'editor-drag-preview-container';

  const preview = document.createElement('div');
  preview.className = 'editor-drag-preview';
  preview.textContent = nodeType;

  container.appendChild(preview);
  document.body.appendChild(container);

  return container;
}
