'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/core'

/** For the `initialFocus` and `finalFocus` of a popup: puts the caret where the editor has it. */
export function useFocusText(editor: Editor) {
  return useCallback(() => {
    if (!editor.isDestroyed) editor.view.focus()
    return false
  }, [editor])
}
