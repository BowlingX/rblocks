'use client'

import { memo } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect } from '../store.js'

import { useEditorStore } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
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

const HoverOverlays = memo(function HoverOverlays() {
  const {
    hoveredNodeId,
    hoveredIframeId,
    hoveredRect,
    hoveredIsSymbol,
    selectedNodeId,
    selectedIframeId,
    isDragging,
  } = useEditorStore(
    useShallow((s) => ({
      hoveredNodeId: s.hoveredNodeId,
      hoveredIframeId: s.hoveredIframeId,
      hoveredRect: s.hoveredRect,
      hoveredIsSymbol: s.hoveredIsSymbol,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
      isDragging: s.isDragging,
    })),
  )
  const richTextRect = useRichTextEditingStore((s) => s.hoveredRichText.rect)

  if (isDragging) return null
  const hoversOtherNode =
    hoveredNodeId !== selectedNodeId || selectedIframeId !== hoveredIframeId

  return (
    <>
      {hoveredNodeId && richTextRect && (
        <RichTextHoverOverlay rect={richTextRect} />
      )}
      {hoveredRect && hoversOtherNode && (
        <NodeOutline
          rect={hoveredRect}
          variant="hover"
          isSymbol={hoveredIsSymbol}
        />
      )}
    </>
  )
})

const SelectionOverlays = memo(function SelectionOverlays({
  doc,
  showOverlays,
}: EditorVisualOverlayProps & { showOverlays: boolean }) {
  const {
    selectedNodeId,
    selectedIframeId,
    selectedRect,
    selectedIsSymbol,
    selectedParentNodeId,
    selectedParentRect,
    isDragging,
    selectParent,
  } = useEditorStore(
    useShallow((s) => ({
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
      selectedRect: s.selectedRect,
      selectedIsSymbol: s.selectedIsSymbol,
      selectedParentNodeId: s.selectedParentNodeId,
      selectedParentRect: s.selectedParentRect,
      isDragging: s.isDragging,
      selectParent: s.selectParent,
    })),
  )

  return (
    <>
      {showOverlays && selectedParentRect && (
        <NodeOutline
          rect={selectedParentRect}
          variant="parent"
          isDragging={isDragging}
        />
      )}
      {selectedRect && selectedNodeId && selectedIframeId && (
        <SelectedNodeOverlay
          doc={doc}
          rect={selectedRect}
          nodeId={selectedNodeId}
          iframeId={selectedIframeId}
          isSymbol={selectedIsSymbol}
          isDragging={isDragging}
          hidden={!showOverlays}
          onSelectParent={selectedParentNodeId ? selectParent : undefined}
        />
      )}
    </>
  )
})

const DropTargetIndicator = memo(function DropTargetIndicator() {
  const dropTarget = useEditorStore((s) => s.dropTarget)
  return dropTarget && <DropIndicator target={dropTarget} />
})

export const EditorVisualOverlay = memo(function EditorVisualOverlay({
  doc,
}: EditorVisualOverlayProps) {
  const showOverlays = useEditorStore((s) => !s.isCanvasTransforming)
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)

  if (isEditingRichText) return null

  return (
    <>
      {showOverlays && <HoverOverlays />}
      <SelectionOverlays doc={doc} showOverlays={showOverlays} />
      {showOverlays && <DropTargetIndicator />}
    </>
  )
})
