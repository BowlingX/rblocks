'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Code2, Quote } from 'lucide-react'

import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'

import { liveEditor } from './live-editor.js'
import { ShortcutToggle } from './shortcut-toggle.js'

type NodeButtonCommand = 'toggleBlockquote' | 'toggleCodeBlock'

interface NodeButtonProps {
  editor: Editor | null
  node: string
  shortcut: ShortcutDefinition
  icon: ReactNode
  command: NodeButtonCommand
}

const NodeButton = memo(function NodeButton({
  editor,
  node,
  shortcut,
  icon,
  command,
}: NodeButtonProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      return {
        isActive: live?.isActive(node) ?? false,
        canToggle: live?.can()[command]() ?? false,
      }
    },
  })

  const onPressedChange = useCallback(() => {
    editor?.chain().focus()[command]().run()
  }, [editor, command])

  return (
    <ShortcutToggle
      shortcut={shortcut}
      icon={icon}
      pressed={state?.isActive ?? false}
      disabled={!state?.canToggle}
      onPressedChange={onPressedChange}
    />
  )
})

const QUOTE_ICON = <Quote />
const CODE_BLOCK_ICON = <Code2 />

export function BlockquoteButton({ editor }: { editor: Editor | null }) {
  return (
    <NodeButton
      editor={editor}
      node="blockquote"
      shortcut={shortcuts.blockquote}
      icon={QUOTE_ICON}
      command="toggleBlockquote"
    />
  )
}

export function CodeBlockButton({ editor }: { editor: Editor | null }) {
  return (
    <NodeButton
      editor={editor}
      node="codeBlock"
      shortcut={shortcuts.codeBlock}
      icon={CODE_BLOCK_ICON}
      command="toggleCodeBlock"
    />
  )
}
