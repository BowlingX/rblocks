'use client'

import { type ReactNode, memo, useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'

import type { RichTextAlignItem } from '#schema'

import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'
import { ToggleGroup } from '#ui/toggle-group'

import { ShortcutToggle } from './shortcut-toggle.js'
import { activeItems, alignState, runToolbarCommand } from './toolbar-model.js'

const ALIGN_BUTTONS: Record<
  RichTextAlignItem,
  { icon: ReactNode; shortcut: ShortcutDefinition }
> = {
  alignLeft: { icon: <AlignLeft />, shortcut: shortcuts.alignLeft },
  alignCenter: { icon: <AlignCenter />, shortcut: shortcuts.alignCenter },
  alignRight: { icon: <AlignRight />, shortcut: shortcuts.alignRight },
  alignJustify: { icon: <AlignJustify />, shortcut: shortcuts.justify },
}

const DEFAULT_ALIGN_ITEMS: readonly RichTextAlignItem[] = [
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
]

interface TextAlignToggleGroupProps {
  editor: Editor | null
  /** Buttons to render in order. Defaults to all four alignment options. */
  items?: readonly RichTextAlignItem[]
}

export const TextAlignToggleGroup = memo(function TextAlignToggleGroup({
  editor,
  items = DEFAULT_ALIGN_ITEMS,
}: TextAlignToggleGroupProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => alignState(ed),
  })
  const value = useMemo(() => activeItems(items, state), [items, state])

  const handleValueChange = useCallback(
    (next: string[]) => {
      const align = (next[0] as RichTextAlignItem | undefined) ?? 'alignLeft'
      runToolbarCommand(editor, { type: 'align', align })
    },
    [editor],
  )

  return (
    <ToggleGroup.Root value={value} onValueChange={handleValueChange}>
      {items.map((item) => (
        <ShortcutToggle
          key={item}
          value={item}
          icon={ALIGN_BUTTONS[item].icon}
          shortcut={ALIGN_BUTTONS[item].shortcut}
          disabled={!state?.[item].enabled}
        />
      ))}
    </ToggleGroup.Root>
  )
})
