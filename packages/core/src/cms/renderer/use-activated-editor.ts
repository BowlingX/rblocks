'use client'

import { useEffect, useRef } from 'react'

import { type Editor, type UseEditorOptions, useEditor } from '@tiptap/react'

function syncEditable(editor: Editor, isActive: boolean) {
  if (editor.isEditable !== isActive) editor.setEditable(isActive)
}

function focusEnd(editor: Editor) {
  if (!editor.isDestroyed) editor.commands.focus('end')
}

function releaseSelection(editor: Editor) {
  if (editor.isDestroyed) return
  editor.commands.blur()
  editor.commands.setTextSelection(editor.state.selection.from)
  const sel = editor.view.dom.ownerDocument.getSelection()
  if (sel && sel.anchorNode && editor.view.dom.contains(sel.anchorNode)) {
    sel.removeAllRanges()
  }
}

/** Editor for an in-canvas rich-text field that becomes editable (and focused) only while its field is being edited. */
export function useActivatedEditor(
  extensions: UseEditorOptions['extensions'],
  editorProps: UseEditorOptions['editorProps'],
  isActive: boolean,
) {
  const editor = useEditor(
    {
      extensions,
      editable: isActive,
      immediatelyRender: true,
      injectCSS: false,
      editorProps,
    },
    [extensions],
  )
  const prevRef = useRef<{ editor: Editor; isActive: boolean } | null>(null)

  useEffect(() => {
    if (!editor) return
    syncEditable(editor, isActive)

    const prev = prevRef.current
    prevRef.current = { editor, isActive }
    // Only act on a real transition: a first render with isActive===false would
    // blur whatever is actually focused (e.g. a sibling popover input).
    if (!prev) return

    const isNewEditor = prev.editor !== editor

    // Microtask: tiptap commands flushSync, which React forbids inside an effect.
    if (isActive && (isNewEditor || !prev.isActive)) {
      queueMicrotask(() => focusEnd(editor))
      return
    }
    if (!isActive && !isNewEditor && prev.isActive) {
      queueMicrotask(() => releaseSelection(editor))
    }
  }, [editor, isActive])

  return editor
}
