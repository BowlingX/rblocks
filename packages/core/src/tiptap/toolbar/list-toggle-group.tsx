'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { List, ListOrdered } from 'lucide-react'

import type { RichTextListItem } from '#schema'

import { shortcuts } from '#ui/shortcuts'
import { ToggleGroup } from '#ui/toggle-group'

import { ShortcutToggle } from './shortcut-toggle.js'
import { activeItems, listState, runToolbarCommand } from './toolbar-model.js'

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
    selector: ({ editor: ed }) => listState(ed, items),
  })
  const value = useMemo(() => activeItems(items, state), [items, state])

  const handleValueChange = useCallback(
    (next: string[]) => {
      const list = (next[0] as RichTextListItem | undefined) ?? null
      runToolbarCommand(editor, { type: 'list', list })
    },
    [editor],
  )

  return (
    <ToggleGroup.Root value={value} onValueChange={handleValueChange}>
      {items.map((item) =>
        item === 'bulletList' ? (
          <ShortcutToggle
            key={item}
            value={item}
            icon={<List />}
            shortcut={shortcuts.bulletList}
            disabled={!state?.bulletList.enabled}
          />
        ) : (
          <ShortcutToggle
            key={item}
            value={item}
            icon={<ListOrdered />}
            shortcut={shortcuts.orderedList}
            disabled={!state?.orderedList.enabled}
          />
        ),
      )}
    </ToggleGroup.Root>
  )
}
