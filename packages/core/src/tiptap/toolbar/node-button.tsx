'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Code2, Quote } from 'lucide-react'
import { useIntl } from 'react-intl'

import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'

import { liveEditor } from './live-editor.js'
import { messages } from './node-button.lang.js'

type NodeButtonCommand = 'toggleBlockquote' | 'toggleCodeBlock'

interface NodeButtonProps {
  editor: Editor | null
  node: string
  label: string
  icon: ReactNode
  command: NodeButtonCommand
}

const NodeButton = memo(function NodeButton({
  editor,
  node,
  label,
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
    <Toolbar.Button
      render={
        <ToggleButton
          icon={icon}
          aria-label={label}
          pressed={state?.isActive ?? false}
          disabled={!state?.canToggle}
          onPressedChange={onPressedChange}
        />
      }
    />
  )
})

const QUOTE_ICON = <Quote />
const CODE_BLOCK_ICON = <Code2 />

export function BlockquoteButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <NodeButton
      editor={editor}
      node="blockquote"
      label={intl.formatMessage(messages.blockquote)}
      icon={QUOTE_ICON}
      command="toggleBlockquote"
    />
  )
}

export function CodeBlockButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <NodeButton
      editor={editor}
      node="codeBlock"
      label={intl.formatMessage(messages.codeBlock)}
      icon={CODE_BLOCK_ICON}
      command="toggleCodeBlock"
    />
  )
}
