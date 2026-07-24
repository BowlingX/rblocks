'use client'

import { memo } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect } from '../store.js'

import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { useEditorStore } from '../store.js'
import { DropIndicator } from './drop-indicator.js'
import { rectToStyle } from './rect-style.js'
import { NodeOutline, SelectedNodeOverlay } from './selection-overlay/index.js'
import styles from './visual-overlay.module.css'

interface RichTextHoverOverlayProps {
  rect: OverlayRect
}

function RichTextHoverOverlay({ rect }: RichTextHoverOverlayProps) {
  return <div className={styles['richTextHover']} style={rectToStyle(rect)} />
}

export interface EditorVisualOverlayProps {
  doc?: PageDocument<SchemaRegistry> | null
}

export const EditorVisualOverlay = memo(function EditorVisualOverlay({
  doc,
}: EditorVisualOverlayProps) {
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
          <NodeOutline
            rect={hoveredRect}
            variant="hover"
            isSymbol={hoveredIsSymbol}
          />
        )}

      {showOverlays && selectedParentRect && (
        <NodeOutline
          rect={selectedParentRect}
          variant="parent"
          isDragging={isDragging}
        />
      )}

      {showOverlays && selectedRect && selectedNodeId && selectedIframeId && (
        <SelectedNodeOverlay
          doc={doc}
          rect={selectedRect}
          nodeId={selectedNodeId}
          iframeId={selectedIframeId}
          isSymbol={selectedIsSymbol}
          isDragging={isDragging}
          onSelectParent={selectedParentNodeId ? selectParent : undefined}
        />
      )}

      {showOverlays && dropTarget && <DropIndicator target={dropTarget} />}
    </>
  )
})
