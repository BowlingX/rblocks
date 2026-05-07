'use client'

import { memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'

import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'

type AlignValue = 'left' | 'center' | 'right' | 'justify'

const ALIGN_ITEMS = (
  [
    { value: 'left', icon: <AlignLeft />, label: 'Align left' },
    { value: 'center', icon: <AlignCenter />, label: 'Align center' },
    { value: 'right', icon: <AlignRight />, label: 'Align right' },
    { value: 'justify', icon: <AlignJustify />, label: 'Justify' },
  ] as const
).map((btn) => (
  <Toolbar.Button
    key={btn.value}
    render={
      <ToggleGroup.Item
        value={btn.value}
        icon={btn.icon}
        aria-label={btn.label}
      />
    }
  />
))

interface TextAlignToggleGroupProps {
  editor: Editor | null
}

export const TextAlignToggleGroup = memo(function TextAlignToggleGroup({
  editor,
}: TextAlignToggleGroupProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): { value: readonly AlignValue[] } => {
      if (!ed) return { value: ['left'] }
      for (const align of ['center', 'right', 'justify'] as const) {
        if (ed.isActive({ textAlign: align })) return { value: [align] }
      }
      return { value: ['left'] }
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
    <ToggleGroup
      value={state?.value as string[] | undefined}
      onValueChange={handleValueChange}
    >
      {ALIGN_ITEMS}
    </ToggleGroup>
  )
})
