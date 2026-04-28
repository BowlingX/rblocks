'use client'

import { memo, useMemo } from 'react'

import type * as Y from 'yjs'

import { Collaboration } from '@tiptap/extension-collaboration'
import { EditorContent, useEditor } from '@tiptap/react'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import { buildExtensions } from '#tiptap/extensions'

interface ReadonlyTiptapViewProps {
  fragment: Y.XmlFragment
  fieldPath: string
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
}

const wrapperStyle = { display: 'contents' } as const

export const ReadonlyTiptapView = memo(function ReadonlyTiptapView({
  fragment,
  fieldPath,
  nodeClasses,
  singleBlock,
}: ReadonlyTiptapViewProps) {
  const extensions = useMemo(
    () => [
      ...buildExtensions({ nodeClasses, singleBlock }),
      Collaboration.configure({ fragment }),
    ],
    [fragment, nodeClasses, singleBlock],
  )

  const editor = useEditor(
    {
      extensions,
      editable: false,
      immediatelyRender: false,
    },
    [extensions],
  )

  return (
    <EditorContent
      data-richtext-field={fieldPath}
      editor={editor}
      style={wrapperStyle}
    />
  )
})
