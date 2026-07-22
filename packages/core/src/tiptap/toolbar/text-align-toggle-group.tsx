'use client'

import { type ReactNode, memo, useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { RichTextAlignItem } from '#schema'

import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'

import { liveEditor } from './live-editor.js'
import { messages } from './text-align-toggle-group.lang.js'

type AlignValue = 'left' | 'center' | 'right' | 'justify'

const ALIGN_BUTTONS: Record<
  RichTextAlignItem,
  { value: AlignValue; icon: ReactNode; label: MessageDescriptor }
> = {
  alignLeft: { value: 'left', icon: <AlignLeft />, label: messages.alignLeft },
  alignCenter: {
    value: 'center',
    icon: <AlignCenter />,
    label: messages.alignCenter,
  },
  alignRight: {
    value: 'right',
    icon: <AlignRight />,
    label: messages.alignRight,
  },
  alignJustify: {
    value: 'justify',
    icon: <AlignJustify />,
    label: messages.justify,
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
  const intl = useIntl()
  const allowed = useMemo(
    () => new Set(items.map((i) => ALIGN_BUTTONS[i].value)),
    [items],
  )

  const state = useEditorState({
    editor,
    selector: ({
      editor: ed,
    }): { value: readonly AlignValue[]; canAlign: boolean } => {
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
          <Toolbar.Button
            key={cfg.value}
            render={
              <ToggleGroup.Item
                value={cfg.value}
                icon={cfg.icon}
                aria-label={intl.formatMessage(cfg.label)}
                disabled={!state?.canAlign}
              />
            }
          />
        )
      })}
    </ToggleGroup.Root>
  )
})
