'use client'

import { memo } from 'react'

import { useCurrentEditor } from '@tiptap/react'
import { useShallow } from 'zustand/react/shallow'

import { useEditorStore } from '../store.js'
import { useRichTextEditingStore } from './richtext-store.js'
import { useRichtextStyleSync } from './richtext-style-sync.js'

export const RichtextEditorStyles = memo(function RichtextEditorStyles({
  editorId,
}: {
  editorId: string
}) {
  const { isEditing, iframeId, nodeId, fieldPath } = useRichTextEditingStore(
    useShallow((s) => ({
      isEditing: s.isEditing,
      iframeId: s.iframeId,
      nodeId: s.nodeId,
      fieldPath: s.fieldPath,
    })),
  )

  const iframes = useEditorStore((s) => s.iframes)
  const { editor } = useCurrentEditor()

  const syncedStyles = useRichtextStyleSync(
    iframeId,
    nodeId,
    fieldPath,
    isEditing,
    editorId,
    iframes,
    editor,
  )

  if (!syncedStyles) return null
  return <style>{syncedStyles}</style>
})
