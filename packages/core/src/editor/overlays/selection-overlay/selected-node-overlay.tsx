'use client'

import { memo, useCallback, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { OverlayRect } from '#editor/store.js'

import { useNodeOverlayControls } from '#editor/canvas-controls/index.js'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import { useCanInsertAt } from '#editor/insert/use-can-insert-at.js'

import { SelectionOverlay } from './selection-overlay.js'

export interface SelectedNodeOverlayProps {
  doc: PageDocument<SchemaRegistry> | null | undefined
  rect: OverlayRect
  nodeId: string
  iframeId: string
  isSymbol: boolean
  isDragging: boolean
  hidden?: boolean
  onSelectParent?: () => void
}

export const SelectedNodeOverlay = memo(function SelectedNodeOverlay({
  doc,
  rect,
  nodeId,
  iframeId,
  isSymbol,
  isDragging,
  hidden,
  onSelectParent,
}: SelectedNodeOverlayProps) {
  const controls = useNodeOverlayControls(doc, nodeId, iframeId)
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const canInsertAt = useCanInsertAt(doc)
  const parentId = doc?.tree.getNodeParentFromKey(nodeId)
  const canAddAfter = useMemo(() => {
    void parentId
    return canInsertAt({ nodeId, position: 'after' })
  }, [canInsertAt, nodeId, parentId])
  const handleAddAfter = useCallback(() => {
    openAddComponent({ nodeId, position: 'after' })
  }, [openAddComponent, nodeId])

  return (
    <SelectionOverlay
      rect={rect}
      iframeId={iframeId}
      isSymbol={isSymbol}
      isDragging={isDragging}
      hidden={hidden}
      onSelectParent={onSelectParent}
      onAddAfter={canAddAfter ? handleAddAfter : undefined}
      actions={controls.actions}
      knobs={controls.knobs}
      nodeLabel={controls.nodeLabel}
    />
  )
})
