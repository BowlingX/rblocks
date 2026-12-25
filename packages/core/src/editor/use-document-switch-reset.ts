'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import type { EditorCanvasStoreBundle } from './canvas/editor-canvas-store.js'

import { cameraOf, rememberView } from './canvas/editor-canvas-store.js'
import { useEditorCanvasContext } from './canvas/index.js'
import { useEditorStoreApi } from './editor-store-context.js'
import { useRichTextEditingStoreApi } from './richtext/richtext-store-context.js'

type Doc = PageDocument<SchemaRegistry>

function applyCamera(doc: Doc, canvas: EditorCanvasStoreBundle) {
  const camera = canvas.views.get(doc.documentId)?.camera
  if (camera) {
    canvas.canvasRef.current?.animateTo(camera.x, camera.y, camera.scale, true)
  } else {
    canvas.store.getState().resetView()
  }
}

/** Clears interaction state when the document changes and, once it has loaded, restores the camera it was left with, or resets the view. */
export function useDocumentSwitchReset(doc: Doc | null, loading: boolean) {
  const canvas = useEditorCanvasContext()
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
  const appliedRef = useRef(false)

  useLayoutEffect(() => {
    if (!doc) return
    return () => {
      if (!appliedRef.current) return
      rememberView(canvas, doc.documentId, { camera: cameraOf(canvas) })
    }
  }, [doc, canvas])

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
      applyCamera(doc, canvas)
    })
  }, [doc, loading, canvas])
}
