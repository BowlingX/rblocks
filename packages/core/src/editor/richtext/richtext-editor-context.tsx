'use client'

import Collaboration from '@tiptap/extension-collaboration'
import { CollaborationCaret } from '@tiptap/extension-collaboration-caret'
import { EditorContext, useEditor } from '@tiptap/react'
import type { ReactNode } from 'react'
import { memo, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useDocumentProvider } from '#cms'
import {
  buildExtensions,
  CustomCaret,
  renderCollabCaret,
  renderCollabSelection,
  SESSION_COLOR,
} from '#tiptap/extensions'
import { useRichTextEditingStore } from '#editor'

interface RichtextEditorProviderProps {
  children: ReactNode
}

export const RichtextEditorProvider = memo(function RichtextEditorProvider({
  children,
}: RichtextEditorProviderProps) {
  const { nodeClasses, singleBlock, fragment } = useRichTextEditingStore(
    useShallow((s) => ({
      nodeClasses: s.nodeClasses,
      singleBlock: s.singleBlock,
      fragment: s.fragment,
    })),
  )

  const provider = useDocumentProvider()

  const extensions = useMemo(
    () => [
      ...buildExtensions({ nodeClasses, singleBlock }),
      CustomCaret,
      ...(fragment ? [Collaboration.configure({ fragment })] : []),
      ...(fragment && provider
        ? [
            CollaborationCaret.configure({
              provider,
              user: { name: 'Anonymous', color: SESSION_COLOR },
              render: renderCollabCaret,
              selectionRender: renderCollabSelection,
            }),
          ]
        : []),
    ],
    [nodeClasses, fragment, singleBlock, provider],
  )

  const editor = useEditor(
    {
      extensions,
      immediatelyRender: false,
      autofocus: 'end',
      editorProps: {
        attributes: {
          style: 'outline: none;',
        },
      },
    },
    [extensions],
  )

  const contextValue = useMemo(() => ({ editor }), [editor])

  return (
    <EditorContext.Provider value={contextValue}>
      {children}
    </EditorContext.Provider>
  )
})
