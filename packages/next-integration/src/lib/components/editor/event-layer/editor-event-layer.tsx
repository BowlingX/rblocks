'use client';

import React, { memo, type RefObject, useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document';
import type { InfiniteCanvasRef } from '@/lib/components/ui/canvas/infinite-canvas';
import * as iframeLayoutObserver from '../iframe-observer';
import { useRichTextEditingStore } from '../richtext/richtext-store';
import { getSelectionInfo } from '../selection';
import type { RegisteredIframe } from '../store';
import { useEditorStore } from '../store';
import { getElementAtPoint, getElementRect, getScale } from '../utils';
import cssStyles from './editor-event-layer.module.css';

// =============================================================================
// RICHTEXT DETECTION HELPER
// =============================================================================

interface RichTextAtPointResult {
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
function isPointInRect(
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
function getRichTextAtPoint(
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

// =============================================================================
// EDITOR EVENT LAYER (handles pointer events and drag/drop)
// =============================================================================

interface EditorEventLayerProps {
  canvasRef: RefObject<InfiniteCanvasRef | null>;
  doc?: PageDocument<SchemaRegistry> | null;
}

export const EditorEventLayer = memo(function EditorEventLayer({
  canvasRef,
  doc,
}: EditorEventLayerProps) {
  // Select all state in one selector with shallow comparison
  const {
    transformedElementRef,
    iframes,
    isCanvasTransforming,
    isDragging,
    hoveredNodeId,
    selectedNodeId,
    selectedIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      isDragging: s.isDragging,
      hoveredNodeId: s.hoveredNodeId,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
    })),
  );

  // Actions are stable, so we can select them separately
  const setLastPointerPosition = useEditorStore(
    (s) => s.setLastPointerPosition,
  );
  const setHovered = useEditorStore((s) => s.setHovered);
  const setSelected = useEditorStore((s) => s.setSelected);

  // RichText editing actions
  const startEditing = useRichTextEditingStore((s) => s.startEditing);
  const setRichTextHovered = useRichTextEditingStore(
    (s) => s.setRichTextHovered,
  );
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing);

  const handleClick = useCallback(
    (e: MouseEvent) => {
      if (
        e.target &&
        !canvasRef.current?.canvasElement?.contains?.(e.target as Node)
      ) {
        return;
      }

      if (isDragging || isCanvasTransforming) {
        return;
      }

      if (!transformedElementRef) return;

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      );
      if (selectedNodeId === result?.nodeId) {
        return setSelected(null, null, null);
      }
      if (result) {
        // Get full selection info including parent
        const selectionInfo = getSelectionInfo(
          transformedElementRef,
          iframes,
          result.iframeId,
          result.nodeId,
        );
        if (selectionInfo) {
          return setSelected(
            selectionInfo.iframeId,
            selectionInfo.nodeId,
            selectionInfo.rect,
            selectionInfo.parent?.nodeId,
            selectionInfo.parent?.rect,
          );
        }
      }
      setSelected(null, null, null);
    },
    [
      transformedElementRef,
      iframes,
      isCanvasTransforming,
      isDragging,
      selectedNodeId,
      setSelected,
      canvasRef,
    ],
  );

  // Handle double-click to enter richtext inline editing
  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      // Skip if already editing, dragging, or transforming
      if (isEditingRichText || isDragging || isCanvasTransforming) return;
      if (!transformedElementRef || !doc) return;

      // Only handle clicks inside canvas
      if (
        e.target &&
        !canvasRef.current?.canvasElement?.contains?.(e.target as Node)
      ) {
        return;
      }

      // Find element at click point
      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      );
      if (!result) return;

      // Find richtext field at click point
      const richText = getRichTextAtPoint(
        transformedElementRef,
        iframes,
        result.iframeId,
        e.clientX,
        e.clientY,
      );
      if (!richText) return;

      // Get Y.XmlFragment from document API
      const fragment = doc.getRichTextFragment(
        richText.nodeId,
        richText.fieldPath,
      );
      if (!fragment) return;

      // Get field metadata for nodeClasses and singleBlock
      const fieldMeta = doc.getFieldMeta(richText.nodeId, richText.fieldPath);
      const nodeClasses =
        fieldMeta?.widget === 'richtext' ? fieldMeta.nodeClasses : undefined;
      const singleBlock =
        fieldMeta?.widget === 'richtext' ? fieldMeta.singleBlock : undefined;

      // Clear selection when entering richtext editing mode
      setSelected(null, null, null);
      setHovered(null);

      // Start editing — the overlay's recalculate() effect handles
      // position and dimensions from the iframe element directly
      startEditing({
        iframeId: result.iframeId,
        nodeId: richText.nodeId,
        fieldPath: richText.fieldPath,
        fragment,
        nodeClasses,
        singleBlock,
      });
    },
    [
      transformedElementRef,
      iframes,
      isCanvasTransforming,
      isDragging,
      isEditingRichText,
      doc,
      startEditing,
      setSelected,
      setHovered,
      canvasRef,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    // globally capture drag and pointermove to keep track of the last pointer position
    window.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        setLastPointerPosition({ x: e.clientX, y: e.clientY });
      },
      { signal: controller.signal },
    );
    window.addEventListener(
      'dragover',
      (e: DragEvent) => {
        setLastPointerPosition({ x: e.clientX, y: e.clientY });
      },
      { signal: controller.signal },
    );
    window.addEventListener('click', handleClick, {
      signal: controller.signal,
    });
    window.addEventListener('dblclick', handleDoubleClick, {
      signal: controller.signal,
    });
    return () => {
      controller.abort();
    };
  }, [handleClick, handleDoubleClick, setLastPointerPosition]);

  // Shared helper: recalculate hover + richtext hover at a screen point
  const recalculateHoverAtPoint = useCallback(
    (screenX: number, screenY: number) => {
      if (!transformedElementRef) return;

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        screenX,
        screenY,
      );
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        });

        const richText = getRichTextAtPoint(
          transformedElementRef,
          iframes,
          result.iframeId,
          screenX,
          screenY,
        );
        if (richText) {
          setRichTextHovered({
            iframeId: richText.iframeId,
            nodeId: richText.nodeId,
            fieldPath: richText.fieldPath,
            rect: richText.screenRect,
          });
        } else {
          setRichTextHovered(null);
        }
      } else {
        setHovered(null);
        setRichTextHovered(null);
      }
    },
    [transformedElementRef, iframes, setHovered, setRichTextHovered],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) return;
      recalculateHoverAtPoint(e.clientX, e.clientY);
    },
    [isDragging, recalculateHoverAtPoint],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!transformedElementRef) return;

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      );
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        });
      }
    },
    [transformedElementRef, iframes, setHovered],
  );

  const handlePointerLeave = useCallback(() => {
    if (!isDragging) {
      setHovered(null);
      setRichTextHovered(null);
    }
  }, [isDragging, setHovered, setRichTextHovered]);

  // Recalculate overlay positions when canvas transform ends
  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return;

    const selectedNodeId = useEditorStore.getState().selectedNodeId;
    const selectedIframeId = useEditorStore.getState().selectedIframeId;
    const lastPointerPosition = useEditorStore.getState().lastPointerPosition;

    // Recalculate selected element position and parent
    if (selectedNodeId && selectedIframeId) {
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        selectedIframeId,
        selectedNodeId,
      );
      if (selectionInfo) {
        setSelected(
          selectionInfo.iframeId,
          selectionInfo.nodeId,
          selectionInfo.rect,
          selectionInfo.parent?.nodeId,
          selectionInfo.parent?.rect,
        );
      }
    }

    // Recalculate hover at last known pointer position
    if (lastPointerPosition) {
      recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y);
    }
  }, [
    isCanvasTransforming,
    transformedElementRef,
    iframes,
    setSelected,
    recalculateHoverAtPoint,
  ]);

  // Subscribe to centralized iframe layout observer to recalculate overlays
  // when any element in the iframe resizes (covers selection, parent, hover)
  useEffect(() => {
    if (!transformedElementRef || !selectedIframeId) return;

    const iframeId = selectedIframeId;

    const handleLayoutChange = () => {
      const state = useEditorStore.getState();
      const { selectedNodeId: nodeId, lastPointerPosition } = state;

      // Recalculate selection + parent overlay
      if (nodeId) {
        const selectionInfo = getSelectionInfo(
          transformedElementRef,
          iframes,
          iframeId,
          nodeId,
        );
        if (selectionInfo) {
          setSelected(
            selectionInfo.iframeId,
            selectionInfo.nodeId,
            selectionInfo.rect,
            selectionInfo.parent?.nodeId,
            selectionInfo.parent?.rect,
          );
        }
      }

      // Recalculate hover at last known pointer position
      if (lastPointerPosition) {
        recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y);
      }
    };

    iframeLayoutObserver.subscribe(iframeId, handleLayoutChange);

    return () => {
      iframeLayoutObserver.unsubscribe(iframeId, handleLayoutChange);
    };
  }, [
    transformedElementRef,
    iframes,
    selectedIframeId,
    setSelected,
    recalculateHoverAtPoint,
  ]);

  // Observe document structure changes (node moves, deletions) and recalculate overlays
  useEffect(() => {
    if (!doc || !transformedElementRef) return;

    let rafId: number | null = null;

    const handleStructureChange = () => {
      // Cancel any pending recalculation
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }

      // Wait for DOM to update after React re-renders
      rafId = requestAnimationFrame(() => {
        rafId = requestAnimationFrame(() => {
          const state = useEditorStore.getState();
          const { selectedNodeId: nodeId, selectedIframeId: iframeId } = state;

          if (nodeId && iframeId) {
            const selectionInfo = getSelectionInfo(
              transformedElementRef,
              iframes,
              iframeId,
              nodeId,
            );
            if (selectionInfo) {
              setSelected(
                selectionInfo.iframeId,
                selectionInfo.nodeId,
                selectionInfo.rect,
                selectionInfo.parent?.nodeId,
                selectionInfo.parent?.rect,
              );
            } else {
              // Node was deleted, clear selection
              setSelected(null, null, null);
            }
          }
        });
      });
    };

    doc.tree.observe(handleStructureChange);

    return () => {
      doc.tree.unobserve(handleStructureChange);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [doc, transformedElementRef, iframes, setSelected]);

  // Hide event layer when editing richtext to allow TipTap to receive events
  if (isEditingRichText) {
    return null;
  }

  return (
    <div
      className={cssStyles.root}
      style={{
        cursor: isDragging ? 'grabbing' : hoveredNodeId ? 'grab' : 'default',
      }}
      draggable
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
    />
  );
});
