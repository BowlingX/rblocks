'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Bold, Code, Highlighter, Italic, Strikethrough } from 'lucide-react'
import { useIntl } from 'react-intl'

import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'

import { liveEditor } from './live-editor.js'
import { messages } from './mark-button.lang.js'

interface MarkButtonProps {
  editor: Editor | null
  /** TipTap mark name (e.g. `bold`, `italic`). */
  mark: string
  /** Accessible label and tooltip. */
  label: string
  icon: ReactNode
}

/**
 * Generic toggle for an inline mark. Reads `isActive` and `can()` reactively
 * from the editor; toggles the mark on click.
 */
const MarkButton = memo(function MarkButton({
  editor,
  mark,
  label,
  icon,
}: MarkButtonProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      return {
        isActive: live?.isActive(mark) ?? false,
        canToggle: live?.can().toggleMark(mark) ?? false,
      }
    },
  })

  const onPressedChange = useCallback(() => {
    editor?.chain().focus().toggleMark(mark).run()
  }, [editor, mark])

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

// Hoist icon ReactElements once — passing fresh JSX into a memoized child on
// every render would defeat its memo (the `icon` prop ref would always change).
const BOLD_ICON = <Bold />
const ITALIC_ICON = <Italic />
const STRIKE_ICON = <Strikethrough />
const CODE_ICON = <Code />
const HIGHLIGHT_ICON = <Highlighter />

export function BoldButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <MarkButton
      editor={editor}
      mark="bold"
      label={intl.formatMessage(messages.bold)}
      icon={BOLD_ICON}
    />
  )
}

export function ItalicButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <MarkButton
      editor={editor}
      mark="italic"
      label={intl.formatMessage(messages.italic)}
      icon={ITALIC_ICON}
    />
  )
}

export function StrikeButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <MarkButton
      editor={editor}
      mark="strike"
      label={intl.formatMessage(messages.strikethrough)}
      icon={STRIKE_ICON}
    />
  )
}

export function InlineCodeButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <MarkButton
      editor={editor}
      mark="code"
      label={intl.formatMessage(messages.inlineCode)}
      icon={CODE_ICON}
    />
  )
}

export function HighlightButton({ editor }: { editor: Editor | null }) {
  const intl = useIntl()
  return (
    <MarkButton
      editor={editor}
      mark="highlight"
      label={intl.formatMessage(messages.highlight)}
      icon={HIGHLIGHT_ICON}
    />
  )
}
