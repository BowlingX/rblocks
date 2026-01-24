'use client';

import { useShallow } from 'zustand/react/shallow';
import { DropIndicator, SelectionOverlay } from './editor-overlays';
import { useRichTextEditingStore } from './editor-richtext-store';
import { useEditorStore } from './editor-store';

// =============================================================================
// RICHTEXT HOVER OVERLAY
// =============================================================================

interface RichTextHoverOverlayProps {
  rect: { top: number; left: number; width: number; height: number };
}

function RichTextHoverOverlay({ rect }: RichTextHoverOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        background: 'rgba(59, 130, 246, 0.08)',
        borderRadius: '2px',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        zIndex: 999,
      }}
    />
  );
}

// =============================================================================
// EDITOR VISUAL OVERLAY (renders selection/drop indicators)
// =============================================================================

export function EditorVisualOverlay() {
  const {
    isCanvasTransforming,
    hoveredNodeId,
    hoveredRect,
    selectedNodeId,
    selectedRect,
    selectedParentNodeId,
    selectedParentRect,
    isDragging,
    dropTarget,
  } = useEditorStore(
    useShallow((s) => ({
      isCanvasTransforming: s.isCanvasTransforming,
      hoveredNodeId: s.hoveredNodeId,
      hoveredIframeId: s.hoveredIframeId,
      hoveredRect: s.hoveredRect,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
      selectedRect: s.selectedRect,
      selectedParentNodeId: s.selectedParentNodeId,
      selectedParentRect: s.selectedParentRect,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
      dropTarget: s.dropTarget,
      logs: s.logs,
    })),
  );

  const { isEditingRichText, hoveredRichText } = useRichTextEditingStore(
    useShallow((s) => ({
      isEditingRichText: s.isEditing,
      hoveredRichText: s.hoveredRichText,
    })),
  );

  const selectParent = useEditorStore((s) => s.selectParent);

  // Hide overlays during canvas transform
  const showOverlays = !isCanvasTransforming;

  // When editing richtext, don't show selection/hover overlays
  if (isEditingRichText) {
    return null;
  }

  return (
    <>
      {/* Richtext hover overlay */}
      {showOverlays && hoveredRichText.rect && !isDragging && (
        <RichTextHoverOverlay rect={hoveredRichText.rect} />
      )}

      {/* Node hover overlay */}
      {showOverlays &&
        hoveredRect &&
        hoveredNodeId !== selectedNodeId &&
        !isDragging && (
          <SelectionOverlay
            rect={hoveredRect}
            color="#3b82f6"
            label={hoveredNodeId ?? undefined}
          />
        )}

      {/* Parent overlay (dotted outline) */}
      {showOverlays && selectedParentRect && (
        <SelectionOverlay
          rect={selectedParentRect}
          color="#9ca3af"
          label={selectedParentNodeId ?? undefined}
          isDragging={isDragging}
          isDotted={true}
        />
      )}

      {/* Selection overlay */}
      {showOverlays && selectedRect && (
        <SelectionOverlay
          rect={selectedRect}
          color="#22c55e"
          label={selectedNodeId ?? undefined}
          isDragging={isDragging}
          showToolbar={true}
          onSelectParent={selectedParentNodeId ? selectParent : undefined}
        />
      )}

      {/* Drop indicator */}
      {showOverlays && dropTarget && <DropIndicator target={dropTarget} />}
    </>
  );
}
