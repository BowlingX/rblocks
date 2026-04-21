'use client'

import { memo } from 'react'

import { EditorContent, useCurrentEditor } from '@tiptap/react'

export const RichtextEditorContent = memo(function RichtextEditorContent() {
  const { editor } = useCurrentEditor()
  return <EditorContent editor={editor} />
})
