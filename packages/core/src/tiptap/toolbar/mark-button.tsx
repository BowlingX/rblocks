'use client'

import { type ReactNode, memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Bold, Code, Highlighter, Italic, Strikethrough } from 'lucide-react'

import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'

import { liveEditor } from './live-editor.js'
import { ShortcutToggle } from './shortcut-toggle.js'

interface MarkButtonProps {
  editor: Editor | null
  /** TipTap mark name (e.g. `bold`, `italic`). */
  mark: string
  /** Supplies the accessible label and the tooltip's keys. */
  shortcut: ShortcutDefinition
  icon: ReactNode
}

const MarkButton = memo(function MarkButton({
  editor,
  mark,
  shortcut,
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
    <ShortcutToggle
      shortcut={shortcut}
      icon={icon}
      pressed={state?.isActive ?? false}
      disabled={!state?.canToggle}
      onPressedChange={onPressedChange}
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
    <MarkButton
      editor={editor}
      mark="bold"
      shortcut={shortcuts.bold}
      icon={BOLD_ICON}
    />
  )
}

export function ItalicButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="italic"
      shortcut={shortcuts.italic}
      icon={ITALIC_ICON}
    />
  )
}

export function StrikeButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="strike"
      shortcut={shortcuts.strike}
      icon={STRIKE_ICON}
    />
  )
}

export function InlineCodeButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="code"
      shortcut={shortcuts.code}
      icon={CODE_ICON}
    />
  )
}

export function HighlightButton({ editor }: { editor: Editor | null }) {
  return (
    <MarkButton
      editor={editor}
      mark="highlight"
      shortcut={shortcuts.highlight}
      icon={HIGHLIGHT_ICON}
    />
  )
}
