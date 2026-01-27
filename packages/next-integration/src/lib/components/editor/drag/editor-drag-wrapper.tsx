'use client';

import React, { memo, type ReactNode, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import './editor-drag-preview.css';
import { useRichTextEditingStore } from '@/lib/components/editor/richtext/richtext-store';
import { type OverlayRect, useEditorStore } from '../store';
import { createDragPreview, getDropInfo, getElementAtPoint } from '../utils';
import cssStyles from './editor-drag-wrapper.module.css';

interface EditorDragWrapperProps {
  children: ReactNode;
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export const EditorDragWrapper = memo(function EditorDragWrapper({
  children,
}: EditorDragWrapperProps) {
  const {
    transformedElementRef,
    iframes,
    isDragging,
    draggedNodeId,
    draggedIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
    })),
  );

  const setDropTarget = useEditorStore((s) => s.setDropTarget);
  const setDragState = useEditorStore((s) => s.setDragState);
  const setDragPreviewElement = useEditorStore((s) => s.setDragPreviewElement);
  const setSelected = useEditorStore((s) => s.setSelected);
  const setHovered = useEditorStore((s) => s.setHovered);
  const log = useEditorStore((s) => s.log);
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing);

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      // Note: We don't want to allow dragging when rich text editing is active
      if (!transformedElementRef || isEditingRichText) {
        e.preventDefault();
        return;
      }

      // Determine drag source and get node info
      const target = e.target as HTMLElement;
      const isToolbarDrag = target.closest('[data-toolbar-drag-handle]');

      let iframeId: string;
      let nodeId: string;
      let nodeType: string;
      let rect: DOMRect | OverlayRect | undefined;

      if (isToolbarDrag) {
        // Drag from toolbar button - use selected node
        const selectedNodeId = useEditorStore.getState().selectedNodeId;
        const selectedIframeId = useEditorStore.getState().selectedIframeId;

        if (!selectedNodeId || !selectedIframeId) {
          e.preventDefault();
          return;
        }

        const iframe = iframes.get(selectedIframeId);
        const foundElement =
          iframe?.iframeRef.current?.contentWindow?.document.querySelector(
            `[data-node-id="${selectedNodeId}"]`,
          );

        if (!foundElement) {
          e.preventDefault();
          return;
        }

        const foundType = foundElement.getAttribute('data-type');
        if (!foundType) {
          e.preventDefault();
          return;
        }

        iframeId = selectedIframeId;
        nodeId = selectedNodeId;
        nodeType = foundType;
        // rect is undefined for toolbar drag, will update selection state
      } else {
        // Drag from canvas - detect element at pointer position
        const result = getElementAtPoint(
          transformedElementRef,
          iframes,
          e.clientX,
          e.clientY,
        );

        if (!result) {
          e.preventDefault();
          return;
        }

        // FIXME: Replace with reading data from schema
        const resultType = result.element.getAttribute('data-type');
        if (!resultType) {
          e.preventDefault();
          return;
        }

        iframeId = result.iframeId;
        nodeId = result.nodeId;
        nodeType = resultType;
        rect = result.rect;
      }

      const preview = createDragPreview(nodeType);

      e.dataTransfer.setDragImage(preview, 0, 0);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', nodeId);

      setDragPreviewElement(preview);
      setDragState(true, iframeId, nodeId);
      setHovered(null);

      // Update selection if dragging from canvas
      if (rect) {
        setSelected(iframeId, nodeId, rect);
      }

      log(
        `Drag started from ${isToolbarDrag ? 'toolbar' : 'canvas'}: ${nodeId}`,
      );
    },
    [
      transformedElementRef,
      iframes,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      log,
      isEditingRichText,
    ],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return;

      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      if (!transformedElementRef || !draggedIframeId) {
        setDropTarget(null);
        return;
      }

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      );

      if (!result) {
        setDropTarget(null);
        return;
      }

      if (
        result.iframeId === draggedIframeId &&
        result.nodeId === draggedNodeId
      ) {
        setDropTarget(null);
        return;
      }

      const draggedIframe = iframes.get(draggedIframeId);
      if (draggedIframe?.iframeRef.current?.contentWindow) {
        const draggedEl =
          draggedIframe.iframeRef.current.contentWindow.document.querySelector(
            `[data-node-id="${draggedNodeId}"]`,
          );
        if (draggedEl?.contains(result.element)) {
          setDropTarget(null);
          return;
        }
      }

      // FIXME: Replace with schema check
      const acceptsChildren =
        result.element.getAttribute('data-accepts-children') === 'true';
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        result.element,
        result.rect,
        acceptsChildren,
      );

      // Get slot info if dropping inside a slot
      let targetNodeId = result.nodeId;
      let slotName: string | undefined | null;

      if (
        position === 'inside' &&
        result.slotElement &&
        result.slotOwnerNodeId
      ) {
        // When dropping inside a slot, use the slot owner as the target
        targetNodeId = result.slotOwnerNodeId;
        slotName = result.slotElement.getAttribute('data-slot');
      }

      setDropTarget({
        iframeId: result.iframeId,
        nodeId: targetNodeId,
        position,
        direction,
        rect: result.rect,
        slotName,
      });
    },
    [
      isDragging,
      transformedElementRef,
      iframes,
      draggedIframeId,
      draggedNodeId,
      setDropTarget,
    ],
  );

  const handleDragEnd = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return;

      e.preventDefault();

      const dragPreview = useEditorStore.getState().dragPreviewElement;
      if (dragPreview) {
        dragPreview.remove();
        setDragPreviewElement(null);
      }

      setDragState(false, null, null);
      setDropTarget(null);
      setSelected(null, null, null);
    },
    [
      isDragging,
      setDragPreviewElement,
      setDragState,
      setDropTarget,
      setSelected,
    ],
  );

  return (
    <div
      role="application"
      className={cssStyles.root}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDrop={handleDragEnd}
    >
      {children}
    </div>
  );
});
