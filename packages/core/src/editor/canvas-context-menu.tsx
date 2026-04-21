'use client'

import { type ReactNode, memo, useCallback, useState } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useEditorCanvasStore } from '#editor/canvas'
import { NodeActionsMenuItems } from '#editor/node-actions'
import { ContextMenu } from '#ui/menu'

import { getSelectionInfo } from './selection.js'
import { useEditorStore } from './store.js'
import { useUndoManager } from './undo-context.js'
import { getElementAtPoint } from './utils.js'

interface CanvasContextMenuProps {
  doc: PageDocument<SchemaRegistry>
  children: ReactNode
}

export const CanvasContextMenu = memo(function CanvasContextMenu({
  doc,
  children,
}: CanvasContextMenuProps) {
  const [contextNodeId, setContextNodeId] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) return

      const state = useEditorStore.getState()
      const { transformedElementRef, iframes, lastPointerPosition } = state

      if (!transformedElementRef || !lastPointerPosition) {
        setContextNodeId(null)
        setVersion((v) => v + 1)
        return
      }

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        lastPointerPosition.x,
        lastPointerPosition.y,
        doc.ydoc.guid,
      )

      const targetNodeId = result?.nodeId ?? null
      setContextNodeId(targetNodeId)
      setVersion((v) => v + 1)

      if (targetNodeId && result) {
        const info = getSelectionInfo(
          transformedElementRef,
          iframes,
          result.iframeId,
          targetNodeId,
        )
        if (info) {
          state.setSelected(info)
        }
      }
    },
    [doc],
  )

  return (
    <ContextMenu.Root onOpenChange={handleOpenChange}>
      <ContextMenu.Trigger data-testid="canvas-context-menu">
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <CanvasContextMenuContent
              key={version}
              doc={doc}
              nodeId={contextNodeId}
            />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
})

function CanvasContextMenuContent({
  doc,
  nodeId,
}: {
  doc: PageDocument<SchemaRegistry>
  nodeId: string | null
}) {
  if (nodeId) {
    return <NodeActionsMenuItems doc={doc} nodeId={nodeId} />
  }
  return <CanvasMenuItems />
}

const CanvasMenuItems = memo(function CanvasMenuItems() {
  const { undo, redo, canUndo, canRedo } = useUndoManager()
  const { zoomIn, zoomOut, zoomTo100, fitToContent } = useEditorCanvasStore(
    useShallow((s) => ({
      zoomIn: s.zoomIn,
      zoomOut: s.zoomOut,
      zoomTo100: s.zoomTo100,
      fitToContent: s.fitToContent,
    })),
  )

  return (
    <>
      <ContextMenu.Item onClick={undo} disabled={!canUndo}>
        Undo
      </ContextMenu.Item>
      <ContextMenu.Item onClick={redo} disabled={!canRedo}>
        Redo
      </ContextMenu.Item>
      <ContextMenu.Separator />
      <ContextMenu.Item onClick={zoomIn}>Zoom In</ContextMenu.Item>
      <ContextMenu.Item onClick={zoomOut}>Zoom Out</ContextMenu.Item>
      <ContextMenu.Item onClick={zoomTo100}>Zoom to 100%</ContextMenu.Item>
      <ContextMenu.Item onClick={fitToContent}>Fit to Content</ContextMenu.Item>
    </>
  )
})
