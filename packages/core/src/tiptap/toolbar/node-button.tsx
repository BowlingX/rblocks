'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Code2, Quote } from 'lucide-react'

import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'

import { ShortcutToggle } from './shortcut-toggle.js'
import {
  type ToggleNode,
  nodeState,
  runToolbarCommand,
} from './toolbar-model.js'

interface NodeButtonProps {
  editor: Editor | null
  node: ToggleNode
  shortcut: ShortcutDefinition
  icon: ReactNode
}

const NodeButton = memo(function NodeButton({
  editor,
  node,
  shortcut,
  icon,
}: NodeButtonProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => nodeState(ed, node),
  })

  const onPressedChange = useCallback(() => {
    runToolbarCommand(editor, { type: 'node', node })
  }, [editor, node])

  return (
    <ShortcutToggle
      shortcut={shortcut}
      icon={icon}
      pressed={state?.active ?? false}
      disabled={!state?.enabled}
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
    />
  )
}
