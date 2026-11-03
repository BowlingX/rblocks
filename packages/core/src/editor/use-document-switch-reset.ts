'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'

import type { StoreApi } from 'zustand'

import type { PageDocument, SchemaRegistry } from '#cms'

import { isSelectableNode } from '#cms/document.js'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import type { EditorCanvasStoreBundle } from './canvas/editor-canvas-store.js'
import type { EditorStore } from './store.js'

import { cameraOf, rememberView } from './canvas/editor-canvas-store.js'
import { useEditorCanvasContext } from './canvas/index.js'
import { useEditorStoreApi } from './editor-store-context.js'
import { useRichTextEditingStoreApi } from './richtext/richtext-store-context.js'
import { selectionFor } from './selection.js'

type Doc = PageDocument<SchemaRegistry>

function currentView(
  canvas: EditorCanvasStoreBundle,
  { selectedIframeId, selectedNodeId }: EditorStore,
) {
  return {
    camera: cameraOf(canvas),
    selection:
      selectedIframeId && selectedNodeId
        ? { iframeId: selectedIframeId, nodeId: selectedNodeId }
        : null,
  }
}

function applyView(
  doc: Doc,
  canvas: EditorCanvasStoreBundle,
  editor: StoreApi<EditorStore>,
) {
  const view = canvas.views.get(doc.documentId)
  const camera = view?.camera
  if (camera) {
    canvas.canvasRef.current?.animateTo(camera.x, camera.y, camera.scale, true)
  } else {
    canvas.store.getState().resetView()
  }
  const selection = view?.selection
  if (!selection || !isSelectableNode(doc, selection.nodeId)) return
  const state = editor.getState()
  state.setSelected(selectionFor(state, selection.iframeId, selection.nodeId))
}

/** Clears interaction state when the document changes and, once it has loaded, restores the camera and selection it was left with, or resets the view. */
export function useDocumentSwitchReset(doc: Doc | null, loading: boolean) {
  const canvas = useEditorCanvasContext()
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
  const appliedRef = useRef(false)

  useLayoutEffect(() => {
    if (!doc) return
    return () => {
      if (!appliedRef.current) return
      rememberView(
        canvas,
        doc.documentId,
        currentView(canvas, store.getState()),
      )
    }
  }, [doc, canvas, store])

  useEffect(() => {
    if (!doc) return
    store.getState().clearInteraction()
    richTextStore.getState().stopEditing()
    appliedRef.current = false
  }, [doc, store, richTextStore])

  useEffect(() => {
    if (!doc || loading || appliedRef.current) return
    return scheduleAfterDomUpdate(() => {
      appliedRef.current = true
      applyView(doc, canvas, store)
    })
  }, [doc, loading, canvas, store])
}
