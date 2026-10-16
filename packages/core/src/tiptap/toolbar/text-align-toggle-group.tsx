'use client'

import { type ReactNode, memo, useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'

import type { RichTextAlignItem } from '#schema'

import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'
import { ToggleGroup } from '#ui/toggle-group'

import type { TextAlignment } from '../renderers/text-align.js'

import { liveEditor } from './live-editor.js'
import { ShortcutToggle } from './shortcut-toggle.js'

type AlignValue = TextAlignment

const ALIGN_BUTTONS: Record<
  RichTextAlignItem,
  { value: AlignValue; icon: ReactNode; shortcut: ShortcutDefinition }
> = {
  alignLeft: {
    value: 'left',
    icon: <AlignLeft />,
    shortcut: shortcuts.alignLeft,
  },
  alignCenter: {
    value: 'center',
    icon: <AlignCenter />,
    shortcut: shortcuts.alignCenter,
  },
  alignRight: {
    value: 'right',
    icon: <AlignRight />,
    shortcut: shortcuts.alignRight,
  },
  alignJustify: {
    value: 'justify',
    icon: <AlignJustify />,
    shortcut: shortcuts.justify,
  },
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
  const allowed = useMemo(
    () => new Set(items.map((i) => ALIGN_BUTTONS[i].value)),
    [items],
  )

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      if (!live)
        return { value: allowed.has('left') ? ['left'] : [], canAlign: false }
      if (!live.can().setTextAlign('left'))
        return { value: [], canAlign: false }
      for (const align of ['center', 'right', 'justify'] as const) {
        if (live.isActive({ textAlign: align })) {
          return { value: allowed.has(align) ? [align] : [], canAlign: true }
        }
      }
      return { value: allowed.has('left') ? ['left'] : [], canAlign: true }
    },
  })

  const handleValueChange = useCallback(
    (next: string[]) => {
      if (!editor) return
      const align = (next[0] as AlignValue | undefined) ?? 'left'
      editor.chain().focus().setTextAlign(align).run()
    },
    [editor],
  )

  return (
    <ToggleGroup.Root
      value={state?.value as string[] | undefined}
      onValueChange={handleValueChange}
    >
      {items.map((item) => {
        const cfg = ALIGN_BUTTONS[item]
        return (
          <ShortcutToggle
            key={cfg.value}
            value={cfg.value}
            icon={cfg.icon}
            shortcut={cfg.shortcut}
            disabled={!state?.canAlign}
          />
        )
      })}
    </ToggleGroup.Root>
  )
})
