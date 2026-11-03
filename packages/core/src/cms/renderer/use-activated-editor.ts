'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { type Editor, type UseEditorOptions, useEditor } from '@tiptap/react'

import type { RichTextInitialSelection } from './rich-text-activation.js'

function syncEditable(editor: Editor, isActive: boolean) {
  if (editor.isEditable !== isActive) editor.setEditable(isActive)
}

type CaretSelection = Exclude<RichTextInitialSelection, { from: number }>

function caretPosition(editor: Editor, selection: CaretSelection) {
  if (typeof selection !== 'object') return selection
  const hit = editor.view.posAtCoords({ left: selection.x, top: selection.y })
  return hit?.pos ?? 'end'
}

/** Focuses `editor` with its caret or selection at `selection`. */
export function focusEditorAt(
  editor: Editor,
  selection: RichTextInitialSelection,
) {
  if (editor.isDestroyed) return
  if (typeof selection === 'object' && 'from' in selection) {
    editor.chain().setTextSelection(selection).focus().run()
    return
  }
  editor.commands.focus(caretPosition(editor, selection))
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

/** Editor for an in-canvas rich-text field that becomes editable, and focused at `initialSelection`, only while its field is being edited. */
export function useActivatedEditor(
  extensions: UseEditorOptions['extensions'],
  editorProps: UseEditorOptions['editorProps'],
  isActive: boolean,
  initialSelection: RichTextInitialSelection = 'end',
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
  const currentSelection = useEffectEvent(() => initialSelection)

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
      const selection = currentSelection()
      queueMicrotask(() => focusEditorAt(editor, selection))
      return
    }
    if (!isActive && !isNewEditor && prev.isActive) {
      queueMicrotask(() => releaseSelection(editor))
    }
  }, [editor, isActive])

  return editor
}
