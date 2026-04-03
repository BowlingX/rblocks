'use client'

import { useCurrentEditor } from '@tiptap/react'
import { memo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useEditorStore, useRichTextEditingStore } from '#editor'
import { useRichtextStyleSync } from './richtext-style-sync'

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
