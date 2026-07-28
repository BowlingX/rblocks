'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/react'

export function useEditingActivation(editor: Editor | null, isActive: boolean) {
  const prevRef = useRef<{ editor: Editor; isActive: boolean } | null>(null)

  useEffect(() => {
    if (!editor) return
    editor.setEditable(isActive)

    const prev = prevRef.current
    prevRef.current = { editor, isActive }
    // Skip on first mount / no-op re-renders: the blur + selection-clear
    // below must only fire when the user *leaves* an active edit, or it
    // steals focus from whatever's actually focused (e.g. a sibling
    // popover input) when a render just happens to start with isActive===false.
    if (!prev) return

    const isNewEditor = prev.editor !== editor

    // Deferred to a microtask: tiptap commands flushSync (e.g. asset node
    // views), which React forbids while still flushing this effect.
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
