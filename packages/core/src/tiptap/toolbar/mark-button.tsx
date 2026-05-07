'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Bold, Code, Highlighter, Italic, Strikethrough } from 'lucide-react'

import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'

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
    selector: ({ editor: ed }) => ({
      isActive: ed?.isActive(mark) ?? false,
      canToggle: ed?.can().toggleMark(mark) ?? false,
    }),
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
  return (
    <MarkButton editor={editor} mark="bold" label="Bold" icon={BOLD_ICON} />
  )
}

export function ItalicButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="italic"
      label="Italic"
      icon={ITALIC_ICON}
    />
  )
}

export function StrikeButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="strike"
      label="Strikethrough"
      icon={STRIKE_ICON}
    />
  )
}

export function InlineCodeButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="code"
      label="Inline code"
      icon={CODE_ICON}
    />
  )
}

export function HighlightButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="highlight"
      label="Highlight"
      icon={HIGHLIGHT_ICON}
    />
  )
}
