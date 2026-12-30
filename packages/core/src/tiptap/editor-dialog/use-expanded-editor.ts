'use client'

import { useCallback, useState } from 'react'

import type { Editor } from '@tiptap/core'

interface Expansion {
  readonly isExpanded: boolean
  /** What the editor showed as it moved. */
  readonly picture: Node | null
}

const COLLAPSED: Expansion = { isExpanded: false, picture: null }

/**
 * Moves an editor between its own place and a larger one, where it stays only
 * while it `canExpand`. The place it is not in shows a picture of its content,
 * taken before React clears the node views and dropped by `onCollapsed`.
 */
export function useExpandedEditor(editor: Editor | null, canExpand: boolean) {
  const [expansion, setExpansion] = useState(COLLAPSED)
  if (expansion.isExpanded && !canExpand) setExpansion(COLLAPSED)
  const setExpanded = useCallback(
    (isExpanded: boolean) =>
      setExpansion({
        isExpanded,
        picture:
          !editor || editor.isDestroyed
            ? null
            : editor.view.dom.cloneNode(true),
      }),
    [editor],
  )
  const onCollapsed = useCallback(() => setExpansion(COLLAPSED), [])
  return { ...expansion, setExpanded, onCollapsed }
}
