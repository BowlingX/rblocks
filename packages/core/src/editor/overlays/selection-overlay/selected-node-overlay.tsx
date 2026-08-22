'use client'

import { memo } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect } from '../../store.js'

import { useNodeOverlayControls } from '../../canvas-controls/index.js'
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
  return (
    <SelectionOverlay
      rect={rect}
      iframeId={iframeId}
      isSymbol={isSymbol}
      isDragging={isDragging}
      hidden={hidden}
      onSelectParent={onSelectParent}
      actions={controls.actions}
      knobs={controls.knobs}
      nodeLabel={controls.nodeLabel}
    />
  )
})
