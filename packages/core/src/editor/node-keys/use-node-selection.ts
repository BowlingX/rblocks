'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { isCanvasFocus } from '#ui/canvas/hooks'

import { useEditorCanvasContext } from '../canvas/editor-canvas-context.js'
import { useEditorFrames } from '../editor-frames-context.js'
import { useEditorStoreApi } from '../editor-store-context.js'
import { useRichTextEditingStoreApi } from '../richtext/richtext-store-context.js'
import { selectionFor } from '../selection.js'
import { isCanvasOverlayElement, scheduleAfterDomUpdate } from '../utils.js'
import { isSelectableNode, selectionAfterRemoval } from './node-relations.js'

type Doc = PageDocument<SchemaRegistry>

/** Elements marked with this attribute pass node shortcuts through, e.g. the outline tree. */
const NODE_KEYS_SCOPE = '[data-node-keys]'

/** Where node keys apply: the canvas alone, or also a `data-node-keys` scope such as the outline. */
export type NodeKeyScope = 'canvas' | 'outline'

/** Selects `nodeId` in the current frame (the primary one when nothing is selected) and pans it into view. */
export function useSelectNode() {
  const editor = useEditorStoreApi()
  const { store: canvas } = useEditorCanvasContext()
  const primaryFrame = useEditorFrames().primary

  return useCallback(
    (nodeId: string | null) => {
      const state = editor.getState()
      if (!nodeId) {
        state.setSelected(null)
        return
      }
      const iframeId = state.selectedIframeId ?? primaryFrame
      const selection = selectionFor(state, iframeId, nodeId)
      state.setSelected(selection)
      if (selection.rect) canvas.getState().scrollToRect(selection.rect)
    },
    [editor, canvas, primaryFrame],
  )
}

/** Like {@link useSelectNode}, but measures once the canvas shows a change just made to the document, such as a removal or paste. */
export function useSelectNodeAfterUpdate() {
  const select = useSelectNode()
  return useCallback(
    (nodeId: string | null) => {
      scheduleAfterDomUpdate(() => select(nodeId))
    },
    [select],
  )
}

/** Runs `edit` on `doc` as its own undo step and selects the node it returns once the canvas shows the change. */
export function useUndoableEdit() {
  const select = useSelectNodeAfterUpdate()
  return useCallback(
    (doc: Doc, edit: () => string | null) => {
      doc.undoManager.stopCapturing()
      select(edit())
    },
    [select],
  )
}

/** Deletes a node as its own undo step and selects its next sibling, previous sibling or parent. */
export function useRemoveNode(doc: Doc) {
  const undoable = useUndoableEdit()
  return useCallback(
    (nodeId: string) => {
      undoable(doc, () => {
        const next = selectionAfterRemoval(doc, nodeId)
        doc.deleteNode(nodeId)
        return next
      })
    },
    [doc, undoable],
  )
}

/**
 * Keyboard access to the selected node of `doc`: `hasKeyFocus` holds while
 * focus is in `scope` and no text is being edited, and `current` is the
 * selected node then.
 */
export function useNodeSelection(doc: Doc, isActive: () => boolean) {
  const editor = useEditorStoreApi()
  const richText = useRichTextEditingStoreApi()

  const hasKeyFocus = useCallback(
    (scope: NodeKeyScope) => {
      const state = editor.getState()
      if (!isActive() || state.isDragging || richText.getState().isEditing) {
        return false
      }
      return (
        isCanvasFocus(state.canvasElement, isCanvasOverlayElement) ||
        (scope === 'outline' &&
          document.activeElement?.closest(NODE_KEYS_SCOPE) != null)
      )
    },
    [editor, richText, isActive],
  )

  const current = useCallback(
    (scope: NodeKeyScope) => {
      const id = editor.getState().selectedNodeId
      return hasKeyFocus(scope) && id && isSelectableNode(doc, id) ? id : null
    },
    [doc, editor, hasKeyFocus],
  )

  return { hasKeyFocus, current }
}
