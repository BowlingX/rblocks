'use client'

import { type ReactNode, memo, useCallback, useState } from 'react'

import { FormattedMessage } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useEditorCanvasStore } from '#editor/canvas'
import { NodeActionsMenuItems } from '#editor/node-actions'
import { ContextMenu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'

import { ClipboardMenuItems } from './clipboard/clipboard-menu-items.js'
import { useEditorStoreApi } from './editor-store-context.js'
import { useRichTextEditingStore } from './richtext/richtext-store-context.js'
import { getSelectionInfo } from './selection.js'
import {
  type EditorStore,
  type EditorStoreApi,
  type PointerPosition,
} from './store.js'
import { useUndoManager } from './undo-context.js'
import { getElementAtPoint } from './utils.js'

type PointResult = ReturnType<typeof getElementAtPoint>

interface CanvasContextMenuProps {
  doc: PageDocument<SchemaRegistry>
  children: ReactNode
}

interface ContextMenuTarget {
  state: EditorStore
  transformedElementRef: NonNullable<EditorStore['transformedElementRef']>
  lastPointerPosition: PointerPosition
}

function readMenuTarget(store: EditorStoreApi) {
  const state = store.getState()
  const { transformedElementRef } = state
  const lastPointerPosition = state.getLastPointerPosition()
  if (!transformedElementRef || !lastPointerPosition) return null
  return { state, transformedElementRef, lastPointerPosition }
}

function selectAtPoint(target: ContextMenuTarget, result: PointResult) {
  if (!result?.nodeId) return
  const info = getSelectionInfo(
    target.transformedElementRef,
    target.state.iframes,
    result.iframeId,
    result.nodeId,
  )
  if (info) target.state.setSelected(info)
}

export const CanvasContextMenu = memo(function CanvasContextMenu({
  doc,
  children,
}: CanvasContextMenuProps) {
  const store = useEditorStoreApi()
  const [contextNodeId, setContextNodeId] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const isRichtextEditing = useRichTextEditingStore((s) => s.isEditing)

  const reset = useCallback(() => {
    setContextNodeId(null)
    setVersion((v) => v + 1)
  }, [])

  const applyResult = useCallback(
    (target: ContextMenuTarget, result: PointResult) => {
      setContextNodeId(result?.nodeId ?? null)
      setVersion((v) => v + 1)
      selectAtPoint(target, result)
    },
    [],
  )

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) return
      const target = readMenuTarget(store)
      if (!target) return reset()
      const result = getElementAtPoint(
        target.transformedElementRef,
        target.state.iframes,
        target.lastPointerPosition.x,
        target.lastPointerPosition.y,
        doc.ydoc.guid,
      )
      applyResult(target, result)
    },
    [doc, store, reset, applyResult],
  )

  return (
    <ContextMenu.Root
      disabled={isRichtextEditing}
      onOpenChange={handleOpenChange}
    >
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
  return <CanvasMenuItems doc={doc} />
}

const CanvasMenuItems = memo(function CanvasMenuItems({
  doc,
}: {
  doc: PageDocument<SchemaRegistry>
}) {
  const { undo, redo, canUndo, canRedo } = useUndoManager()
  const { zoomIn, zoomOut, zoomTo100, fitToContent, resetView } =
    useEditorCanvasStore(
      useShallow((s) => ({
        zoomIn: s.zoomIn,
        zoomOut: s.zoomOut,
        zoomTo100: s.zoomTo100,
        fitToContent: s.fitToContent,
        resetView: s.resetView,
      })),
    )
  const handleResetView = useCallback(() => resetView(), [resetView])

  return (
    <>
      <ContextMenu.ShortcutItem
        shortcut={shortcuts.undo}
        onClick={undo}
        disabled={!canUndo}
      />
      <ContextMenu.ShortcutItem
        shortcut={shortcuts.redo}
        onClick={redo}
        disabled={!canRedo}
      />
      <ClipboardMenuItems doc={doc} nodeId={null} />
      <ContextMenu.Separator />
      <ContextMenu.ShortcutItem shortcut={shortcuts.zoomIn} onClick={zoomIn} />
      <ContextMenu.ShortcutItem
        shortcut={shortcuts.zoomOut}
        onClick={zoomOut}
      />
      <ContextMenu.ShortcutItem
        shortcut={shortcuts.zoomTo100}
        onClick={zoomTo100}
      />
      <ContextMenu.ShortcutItem
        shortcut={shortcuts.zoomToFit}
        onClick={fitToContent}
      />
      <ContextMenu.Separator />
      <ContextMenu.Item onClick={handleResetView}>
        <FormattedMessage defaultMessage="Reset View" />
      </ContextMenu.Item>
    </>
  )
})
