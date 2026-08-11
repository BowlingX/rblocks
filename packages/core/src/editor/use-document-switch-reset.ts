'use client'

import { useEffect, useRef } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useEditorCanvasStore } from './canvas/index.js'
import { useEditorStoreApi } from './editor-store-context.js'
import { useRichTextEditingStore } from './richtext/richtext-store.js'
import { scheduleAfterDomUpdate } from './utils.js'

export function useDocumentSwitchReset(
  doc: PageDocument<SchemaRegistry> | null,
  loading: boolean,
) {
  const resetView = useEditorCanvasStore((s) => s.resetView)
  const store = useEditorStoreApi()
  const didResetRef = useRef(false)

  useEffect(() => {
    if (!doc) return
    store.getState().clearInteraction()
    useRichTextEditingStore.getState().stopEditing()
    didResetRef.current = false
  }, [doc, store])

  useEffect(() => {
    if (loading) {
      didResetRef.current = false
      return
    }
    if (!doc || didResetRef.current) return
    didResetRef.current = true
    return scheduleAfterDomUpdate(() => resetView())
  }, [doc, loading, resetView])
}
