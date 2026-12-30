'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { Selection } from '@tiptap/pm/state'
import { type Editor, type UseEditorOptions, useEditor } from '@tiptap/react'

import type { RichTextInitialSelection } from './rich-text-activation.js'

function syncEditable(editor: Editor, isActive: boolean) {
  if (editor.isEditable !== isActive) editor.setEditable(isActive)
}

/** An initial selection that places a caret rather than selecting a range. */
export type CaretSelection = Exclude<RichTextInitialSelection, { from: number }>

function textSelection(editor: Editor, selection: RichTextInitialSelection) {
  const end = editor.state.doc.content.size
  if (typeof selection === 'number') return selection
  if (selection === 'end') return end
  if ('from' in selection) return selection
  const hit = editor.view.posAtCoords({ left: selection.x, top: selection.y })
  return hit?.pos ?? end
}

/**
 * Focuses `editor` with its caret or selection at `selection` and scrolls that
 * into view. The focus does not scroll, as iOS zooms into small text it
 * scrolls to, and a focused editor is not focused again, as iOS then drops the
 * keyboard a touch raised.
 */
export function focusEditorAt(
  editor: Editor,
  selection: RichTextInitialSelection,
) {
  if (editor.isDestroyed) return
  editor.commands.setTextSelection(textSelection(editor, selection))
  if (!editor.isFocused) editor.view.focus()
  editor.commands.scrollIntoView()
}

function releaseSelection(editor: Editor) {
  if (editor.isDestroyed) return
  editor.commands.blur()
  const { $from } = editor.state.selection
  const caret =
    Selection.findFrom($from, 1, true) ?? Selection.findFrom($from, -1, true)
  editor.commands.setTextSelection(caret?.from ?? $from.pos)
  const sel = editor.view.dom.ownerDocument.getSelection()
  if (sel && sel.anchorNode && editor.view.dom.contains(sel.anchorNode)) {
    sel.removeAllRanges()
  }
}

interface Rendered {
  editor: Editor
  isActive: boolean
}

/** Focuses `editor` at `selection` as `focusEditorAt` does, once a new editor ran `create`, whose plugin reconfigure drops a published caret. */
export function focusSoon(editor: Editor, selection: RichTextInitialSelection) {
  if (editor.isInitialized) focusEditorAt(editor, selection)
  else editor.once('create', () => focusEditorAt(editor, selection))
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

interface EditorOptions extends Pick<UseEditorOptions, 'content' | 'onUpdate'> {
  /** Focuses an editor that mounts active, too. */
  focusOnMount?: boolean
}

/** Editor for an in-canvas rich-text field that becomes editable, and focused at `initialSelection`, only while its field is being edited. `content` and `onUpdate` are for an editor without a fragment. */
export function useActivatedEditor(
  extensions: UseEditorOptions['extensions'],
  editorProps: UseEditorOptions['editorProps'],
  isActive: boolean,
  initialSelection: RichTextInitialSelection = 'end',
  { focusOnMount = false, content, onUpdate }: EditorOptions = {},
) {
  const editor = useEditor(
    {
      extensions,
      content,
      editable: isActive,
      immediatelyRender: true,
      injectCSS: false,
      editorProps,
      onUpdate,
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
      releaseSelection(editor)
    }
  }, [editor, isActive])

  return editor
}
