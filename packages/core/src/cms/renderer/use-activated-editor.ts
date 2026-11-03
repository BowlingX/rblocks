'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { type Editor, type UseEditorOptions, useEditor } from '@tiptap/react'

import type { RichTextInitialSelection } from './rich-text-activation.js'

function syncEditable(editor: Editor, isActive: boolean) {
  if (editor.isEditable !== isActive) editor.setEditable(isActive)
}

/** An initial selection that places a caret rather than selecting a range. */
export type CaretSelection = Exclude<RichTextInitialSelection, { from: number }>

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

interface Rendered {
  editor: Editor
  isActive: boolean
}

// Microtask: tiptap commands flushSync, which React forbids inside an effect.
function focusSoon(editor: Editor, selection: RichTextInitialSelection) {
  queueMicrotask(() => focusEditorAt(editor, selection))
}

function turnedActive(prev: Rendered, editor: Editor, isActive: boolean) {
  return isActive && (prev.editor !== editor || !prev.isActive)
}

function turnedInactive(prev: Rendered, editor: Editor, isActive: boolean) {
  return !isActive && prev.editor === editor && prev.isActive
}

// Only act on a real transition: a first render with isActive===false would
// blur whatever is actually focused (e.g. a sibling popover input).
function focuses(
  prev: Rendered | null,
  editor: Editor,
  isActive: boolean,
  focusOnMount: boolean,
) {
  if (!prev) return isActive && focusOnMount
  return turnedActive(prev, editor, isActive)
}

/** Editor for an in-canvas rich-text field that becomes editable, and focused at `initialSelection`, only while its field is being edited; with `focusOnMount` also when it mounts active. */
export function useActivatedEditor(
  extensions: UseEditorOptions['extensions'],
  editorProps: UseEditorOptions['editorProps'],
  isActive: boolean,
  initialSelection: RichTextInitialSelection = 'end',
  focusOnMount = false,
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
  const prevRef = useRef<Rendered | null>(null)
  const currentSelection = useEffectEvent(() => initialSelection)
  const focusesOnMount = useEffectEvent(() => focusOnMount)

  useEffect(() => {
    if (!editor) return
    syncEditable(editor, isActive)

    const prev = prevRef.current
    prevRef.current = { editor, isActive }
    if (focuses(prev, editor, isActive, focusesOnMount())) {
      focusSoon(editor, currentSelection())
    } else if (prev && turnedInactive(prev, editor, isActive)) {
      queueMicrotask(() => releaseSelection(editor))
    }
  }, [editor, isActive])

  return editor
}
