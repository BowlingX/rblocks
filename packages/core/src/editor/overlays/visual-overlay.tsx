'use client'

import { memo, useMemo } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { useEditorStore, type OverlayRect } from '../store.js'
import { DropIndicator } from './drop-indicator.js'
import { SelectionOverlay } from './selection-overlay.js'
import styles from './visual-overlay.module.css'

interface RichTextHoverOverlayProps {
  rect: OverlayRect
}

function RichTextHoverOverlay({ rect }: RichTextHoverOverlayProps) {
  const style = useMemo(
    () => ({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    }),
    [rect.top, rect.left, rect.width, rect.height],
  )
  return <div className={styles['richTextHover']} style={style} />
}

export const EditorVisualOverlay = memo(function EditorVisualOverlay() {
  const {
    isCanvasTransforming,
    hoveredNodeId,
    hoveredRect,
    hoveredIsSymbol,
    selectedNodeId,
    selectedRect,
    selectedIsSymbol,
    selectedParentNodeId,
    selectedIframeId,
    hoveredIframeId,
    selectedParentRect,
    isDragging,
    dropTarget,
  } = useEditorStore(
    useShallow((s) => ({
      isCanvasTransforming: s.isCanvasTransforming,
      hoveredNodeId: s.hoveredNodeId,
      hoveredIframeId: s.hoveredIframeId,
      hoveredRect: s.hoveredRect,
      hoveredIsSymbol: s.hoveredIsSymbol,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
      selectedRect: s.selectedRect,
      selectedIsSymbol: s.selectedIsSymbol,
      selectedParentNodeId: s.selectedParentNodeId,
      selectedParentRect: s.selectedParentRect,
      isDragging: s.isDragging,
      dropTarget: s.dropTarget,
    })),
  )

  const { isEditingRichText, hoveredRichText } = useRichTextEditingStore(
    useShallow((s) => ({
      isEditingRichText: s.isEditing,
      hoveredRichText: s.hoveredRichText,
    })),
  )

  const selectParent = useEditorStore((s) => s.selectParent)

  // Hide overlays during canvas transform
  const showOverlays = !isCanvasTransforming

  // When editing richtext, don't show selection/hover overlays
  if (isEditingRichText) {
    return null
  }

  return (
    <>
      {showOverlays && hoveredNodeId && hoveredRichText.rect && !isDragging && (
        <RichTextHoverOverlay rect={hoveredRichText.rect} />
      )}

      {showOverlays &&
        hoveredRect &&
        (hoveredNodeId !== selectedNodeId ||
          selectedIframeId !== hoveredIframeId) &&
        !isDragging && (
          <SelectionOverlay
            rect={hoveredRect}
            color={hoveredIsSymbol ? '#a855f7' : '#3b82f6'}
            label={hoveredNodeId ?? undefined}
          />
        )}

      {showOverlays && selectedParentRect && (
        <SelectionOverlay
          rect={selectedParentRect}
          color="#9ca3af"
          label={selectedParentNodeId ?? undefined}
          isDragging={isDragging}
          isDotted={true}
        />
      )}

      {showOverlays && selectedRect && (
        <SelectionOverlay
          rect={selectedRect}
          color={selectedIsSymbol ? '#a855f7' : '#22c55e'}
          label={selectedNodeId ?? undefined}
          isDragging={isDragging}
          showToolbar={true}
          onSelectParent={selectedParentNodeId ? selectParent : undefined}
        />
      )}

      {showOverlays && dropTarget && <DropIndicator target={dropTarget} />}
    </>
  )
})
