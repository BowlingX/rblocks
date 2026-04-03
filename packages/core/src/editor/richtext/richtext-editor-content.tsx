'use client'

import { EditorContent, useCurrentEditor } from '@tiptap/react'
import { memo } from 'react'

export const RichtextEditorContent = memo(function RichtextEditorContent() {
  const { editor } = useCurrentEditor()
  return <EditorContent editor={editor} />
})
