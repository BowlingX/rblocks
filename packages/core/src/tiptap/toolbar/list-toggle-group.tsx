'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { List, ListOrdered } from 'lucide-react'

import type { RichTextListItem } from '#schema'

import { shortcuts } from '#ui/shortcuts'
import { ToggleGroup } from '#ui/toggle-group'

import { liveEditor } from './live-editor.js'
import { ShortcutToggle } from './shortcut-toggle.js'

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
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      if (!live) return { value: [], canBullet: false, canOrdered: false }
      // Disabled features unregister their command — guard by rendered items
      const edCan = live.can()
      const can = {
        canBullet: items.includes('bulletList')
          ? edCan.toggleBulletList()
          : false,
        canOrdered: items.includes('orderedList')
          ? edCan.toggleOrderedList()
          : false,
      }
      if (live.isActive('bulletList')) return { value: ['bullet'], ...can }
      if (live.isActive('orderedList')) return { value: ['ordered'], ...can }
      return { value: [], ...can }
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
    <ToggleGroup.Root
      value={state?.value as string[] | undefined}
      onValueChange={handleValueChange}
    >
      {items.map((item) =>
        item === 'bulletList' ? (
          <ShortcutToggle
            key="bullet"
            value="bullet"
            icon={<List />}
            shortcut={shortcuts.bulletList}
            disabled={!state?.canBullet}
          />
        ) : (
          <ShortcutToggle
            key="ordered"
            value="ordered"
            icon={<ListOrdered />}
            shortcut={shortcuts.orderedList}
            disabled={!state?.canOrdered}
          />
        ),
      )}
    </ToggleGroup.Root>
  )
}
