'use client'

import { memo, useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect } from '../../store.js'

import { useNodeOverlayControls } from '../../canvas-controls/index.js'
import { useEditorStore } from '../../editor-store-context.js'
import { typesInsertableAt } from '../../insert/insert-placement.js'
import { useReachableComponentTypes } from '../../sidebar/add-component-popover/use-reachable-component-types.js'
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
  const reachable = useReachableComponentTypes()
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const canAddAfter =
    doc != null &&
    typesInsertableAt(doc, { nodeId, position: 'after' }, reachable).length > 0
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
