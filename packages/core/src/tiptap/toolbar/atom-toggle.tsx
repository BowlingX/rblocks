'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import {
  Bold,
  Code,
  Code2,
  Highlighter,
  Italic,
  Quote,
  Strikethrough,
} from 'lucide-react'

import {
  type ToggleTool,
  type ToolbarCommand,
  atomState,
  runToolbarCommand,
} from '#tiptap/toolbar-model'
import { shortcuts } from '#ui/shortcuts'

import { ShortcutToggle } from './shortcut-toggle.js'

const ATOM_TOGGLES: Readonly<
  Record<ToggleTool, { icon: ReactNode; command: ToolbarCommand }>
> = {
  bold: { icon: <Bold />, command: { type: 'mark', mark: 'bold' } },
  italic: { icon: <Italic />, command: { type: 'mark', mark: 'italic' } },
  strike: {
    icon: <Strikethrough />,
    command: { type: 'mark', mark: 'strike' },
  },
  code: { icon: <Code />, command: { type: 'mark', mark: 'code' } },
  highlight: {
    icon: <Highlighter />,
    command: { type: 'mark', mark: 'highlight' },
  },
  blockquote: {
    icon: <Quote />,
    command: { type: 'node', node: 'blockquote' },
  },
  codeBlock: { icon: <Code2 />, command: { type: 'node', node: 'codeBlock' } },
}

interface AtomToggleProps {
  editor: Editor | null
  item: ToggleTool
}

/** A toolbar toggle for a mark or a block node, named by its catalog shortcut. */
export const AtomToggle = memo(function AtomToggle({
  editor,
  item,
}: AtomToggleProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => atomState(ed, item),
  })
  const { icon, command } = ATOM_TOGGLES[item]

  const onPressedChange = useCallback(() => {
    runToolbarCommand(editor, command)
  }, [editor, command])

  return (
    <ShortcutToggle
      shortcut={shortcuts[item]}
      icon={icon}
      pressed={state?.active ?? false}
      disabled={!state?.enabled}
      onPressedChange={onPressedChange}
    />
  )
})
