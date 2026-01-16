'use client';

import React, { type RefObject, useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { InfiniteCanvasRef } from '@/lib/components/ui/canvas/infinite-canvas';
import { getSelectionInfo } from './editor-selection';
import { useEditorStore } from './editor-store';
import { getElementAtPoint } from './editor-utils';

// =============================================================================
// EDITOR EVENT LAYER (handles pointer events and drag/drop)
// =============================================================================

interface EditorEventLayerProps {
  canvasRef: RefObject<InfiniteCanvasRef | null>;
}

export function EditorEventLayer({ canvasRef }: EditorEventLayerProps) {
  // Select all state in one selector with shallow comparison
  const {
    transformedElementRef,
    iframes,
    isCanvasTransforming,
    isDragging,
    hoveredNodeId,
    selectedNodeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      isDragging: s.isDragging,
      hoveredNodeId: s.hoveredNodeId,
      selectedNodeId: s.selectedNodeId,
    })),
  );

  // Actions are stable, so we can select them separately
  const setLastPointerPosition = useEditorStore(
    (s) => s.setLastPointerPosition,
  );
  const setHovered = useEditorStore((s) => s.setHovered);
  const setSelected = useEditorStore((s) => s.setSelected);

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
    return () => {
      controller.abort();
    };
  }, [handleClick, setLastPointerPosition]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging || !transformedElementRef) return;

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
      } else {
        setHovered(null);
      }
    },
    [transformedElementRef, iframes, isDragging, setHovered],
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
    }
  }, [isDragging, setHovered]);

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

    // For hovered element, verify it's still under the pointer
    if (lastPointerPosition) {
      const { x, y } = lastPointerPosition;
      const result = getElementAtPoint(transformedElementRef, iframes, x, y);

      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        });
      } else {
        setHovered(null);
      }
    }
  }, [
    isCanvasTransforming,
    transformedElementRef,
    iframes,
    setHovered,
    setSelected,
  ]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        cursor: isDragging ? 'grabbing' : hoveredNodeId ? 'grab' : 'default',
        touchAction: 'none',
      }}
      draggable
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
    />
  );
}
