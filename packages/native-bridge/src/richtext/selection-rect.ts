import { caretCoords } from '@rblocks/core/internal/tiptap/caret-coords.js'
import { selectedCellsRect } from '@rblocks/core/internal/tiptap/table/index.js'

import type { Rect } from '#protocol'

import type { FieldEditor } from './richtext-store.js'

/** The box of a document range in its document's client coordinates; null while it has no size. */
export function rangeRect(editor: FieldEditor, from: number, to: number) {
  const { view } = editor
  const range = view.dom.ownerDocument.createRange()
  const start = view.domAtPos(from)
  const end = view.domAtPos(to)
  range.setStart(start.node, start.offset)
  range.setEnd(end.node, end.offset)
  const { left, top, width, height } = range.getBoundingClientRect()
  return width > 0 || height > 0 ? { x: left, y: top, width, height } : null
}

function caretRect(editor: FieldEditor, pos: number): Rect {
  const { left, top, right, bottom } = caretCoords(editor.view, pos)
  return {
    x: left,
    y: top,
    width: Math.max(right - left, 1),
    height: Math.max(bottom - top, 0),
  }
}

/** The box of the selected text or cells in its document's client coordinates, or the caret's while there are none. */
export function selectionRect(editor: FieldEditor): Rect {
  const { from, to, empty } = editor.state.selection
  return (
    selectedCellsRect(editor) ??
    ((!empty && rangeRect(editor, from, to)) || caretRect(editor, from))
  )
}
