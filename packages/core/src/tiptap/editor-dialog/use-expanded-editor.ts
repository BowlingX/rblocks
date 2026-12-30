'use client'

import { useCallback, useState } from 'react'

import type { Editor } from '@tiptap/core'

interface Expansion {
  readonly isExpanded: boolean
  /** What the editor showed as it moved. */
  readonly picture: Node | null
}

/**
 * Moves an editor between its own place and a larger one. The place it is not
 * in shows a picture of its content, taken before React clears the node views.
 */
export function useExpandedEditor(editor: Editor | null) {
  const [expansion, setExpansion] = useState<Expansion>({
    isExpanded: false,
    picture: null,
  })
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
  return { ...expansion, setExpanded }
}
