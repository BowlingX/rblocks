'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/react'

import { syncCollaborationUndo } from '#tiptap/extensions'

export function useEditingActivation(editor: Editor | null, isActive: boolean) {
  const prevRef = useRef<{ editor: Editor; isActive: boolean } | null>(null)

  useEffect(() => {
    if (!editor) return
    editor.setEditable(isActive)
    syncCollaborationUndo(editor)

    const prev = prevRef.current
    prevRef.current = { editor, isActive }
    // Only act on a real transition: a first render with isActive===false would
    // blur whatever is actually focused (e.g. a sibling popover input).
    if (!prev) return

    const isNewEditor = prev.editor !== editor

    // Microtask: tiptap commands flushSync, which React forbids inside an effect.
    if (isActive && (isNewEditor || !prev.isActive)) {
      queueMicrotask(() => {
        if (!editor.isDestroyed) editor.commands.focus('end')
      })
      return
    }
    if (!isActive && !isNewEditor && prev.isActive) {
      queueMicrotask(() => {
        if (editor.isDestroyed) return
        editor.commands.blur()
        editor.commands.setTextSelection(editor.state.selection.from)
        const sel = editor.view.dom.ownerDocument.getSelection()
        if (sel && sel.anchorNode && editor.view.dom.contains(sel.anchorNode)) {
          sel.removeAllRanges()
        }
      })
    }
  }, [editor, isActive])
}
