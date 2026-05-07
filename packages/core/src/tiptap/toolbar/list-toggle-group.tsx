'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { List, ListOrdered } from 'lucide-react'

import type { RichTextListItem } from '#schema'

import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'

type ListValue = 'bullet' | 'ordered'

const DEFAULT_LIST_ITEMS: readonly RichTextListItem[] = [
  'bulletList',
  'orderedList',
]

interface ListToggleGroupProps {
  editor: Editor | null
  /** Buttons to render in order. Defaults to both list types. */
  items?: readonly RichTextListItem[]
}

export function ListToggleGroup({
  editor,
  items = DEFAULT_LIST_ITEMS,
}: ListToggleGroupProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): { value: readonly ListValue[] } => {
      if (!ed) return { value: [] }
      if (ed.isActive('bulletList')) return { value: ['bullet'] }
      if (ed.isActive('orderedList')) return { value: ['ordered'] }
      return { value: [] }
    },
  })

  const handleValueChange = useCallback(
    (next: string[]) => {
      if (!editor) return
      const wanted = next[0] as ListValue | undefined
      const chain = editor.chain().focus()
      if (!wanted) {
        if (editor.isActive('bulletList')) chain.toggleBulletList().run()
        else if (editor.isActive('orderedList')) chain.toggleOrderedList().run()
        return
      }
      if (wanted === 'bullet') chain.toggleBulletList().run()
      else chain.toggleOrderedList().run()
    },
    [editor],
  )

  return (
    <ToggleGroup
      value={state?.value as string[] | undefined}
      onValueChange={handleValueChange}
    >
      {items.map((item) =>
        item === 'bulletList' ? (
          <Toolbar.Button
            key="bullet"
            render={
              <ToggleGroup.Item
                value="bullet"
                icon={<List />}
                aria-label="Bullet list"
              />
            }
          />
        ) : (
          <Toolbar.Button
            key="ordered"
            render={
              <ToggleGroup.Item
                value="ordered"
                icon={<ListOrdered />}
                aria-label="Ordered list"
              />
            }
          />
        ),
      )}
    </ToggleGroup>
  )
}
