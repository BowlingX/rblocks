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
    // Note:
    // Skip the transition side-effects on first mount and on no-op
    // re-renders. The blur + selection clear below must only fire when
    // the user *leaves* an active edit — otherwise a render that just
    // happens to start with `isActive === false` will steal the document
    // selection from whatever element is actually focused (e.g. a
    // sibling input in the popover form), leaving it focused but with
    // no caret until the browser regains focus.
    if (!prev) return

    const isNewEditor = prev.editor !== editor

    // Note: Deferred to a microtask: commands dispatch transactions, which make
    // tiptap's React node views (e.g. assets) flushSync. This is forbidden while
    // React is still flushing this effect after a discrete event.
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
