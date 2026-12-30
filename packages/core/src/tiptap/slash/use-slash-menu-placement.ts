'use client'

import { type ComponentProps, useMemo, useState } from 'react'

import type { Editor } from '@tiptap/core'
import type { BubbleMenu } from '@tiptap/react/menus'

import { useEditorState } from '@tiptap/react'

import { isRightToLeft } from '#utils/is-right-to-left.js'

type ReactBubbleMenuProps = ComponentProps<typeof BubbleMenu>

interface SlashMenuPlacement {
  positioned: boolean
  options: ReactBubbleMenuProps['options']
}

const BASE_OFFSET = 8

const fitHeight: NonNullable<ReactBubbleMenuProps['options']>['size'] = {
  apply: ({ availableHeight, elements }) =>
    elements.floating.style.setProperty(
      '--available-height',
      `${availableHeight - BASE_OFFSET}px`,
    ),
}

function isLineRightToLeft(editor: Editor | null) {
  if (!editor || editor.isDestroyed) return false
  const { node } = editor.view.domAtPos(editor.state.selection.from)
  const element = node instanceof Element ? node : node.parentElement
  return !!element && isRightToLeft(element)
}

/** The menu hangs from the slash, towards where its line goes. */
export function useSlashMenuPlacement(
  editor: Editor | null,
  active: boolean,
  getReferenceScale: (() => number) | undefined,
): SlashMenuPlacement {
  const [positioned, setPositioned] = useState(false)
  const placement = useEditorState({
    editor,
    selector: () =>
      active && isLineRightToLeft(editor) ? 'bottom-end' : 'bottom-start',
  })
  const options = useMemo<ReactBubbleMenuProps['options']>(
    () => ({
      placement: placement ?? 'bottom-start',
      offset: getReferenceScale
        ? () => BASE_OFFSET * getReferenceScale()
        : BASE_OFFSET,
      size: fitHeight,
      onUpdate: () => setPositioned(true),
      onHide: () => setPositioned(false),
    }),
    [getReferenceScale, placement],
  )
  return { positioned, options }
}
