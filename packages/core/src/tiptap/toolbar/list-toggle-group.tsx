'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { List, ListOrdered } from 'lucide-react'

import type { RichTextListItem } from '#schema'

import { runToolbarCommand } from '#tiptap/toolbar-model'
import { activeItems, listState } from '#tiptap/toolbar-model/toolbar-state.js'
import { shortcuts } from '#ui/shortcuts'
import { ToggleGroup } from '#ui/toggle-group'

import { LIST_ITEMS } from './capabilities/resolve.js'
import { ShortcutToggle } from './shortcut-toggle.js'

const LIST_ICONS: Record<RichTextListItem, ReactNode> = {
  bulletList: <List />,
  orderedList: <ListOrdered />,
}

interface ListToggleGroupProps {
  editor: Editor | null
  /** Buttons to render in order. Defaults to both list types. */
  items?: readonly RichTextListItem[]
}

export function ListToggleGroup({
  editor,
  items = LIST_ITEMS,
}: ListToggleGroupProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => listState(ed),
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
      {items.map((item) => (
        <ShortcutToggle
          key={item}
          value={item}
          icon={LIST_ICONS[item]}
          shortcut={shortcuts[item]}
          disabled={!state?.[item].enabled}
        />
      ))}
    </ToggleGroup.Root>
  )
}
