import type { Editor } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'

import { caretCoords } from '#tiptap/caret-coords.js'
import { cutToTable, selectedCellsRect } from '#tiptap/table'

/** Takes a rect from the client coordinates of the editor's document to those of the menu's. */
export type ProjectRect = (rect: DOMRect) => DOMRect

/** Adds room above and below. */
const spread = ({ x, y, width, height }: DOMRect, by: number) =>
  new DOMRect(x, y - by, width, height + by * 2)

/** What Floating UI places a menu beside, measured anew each time; `margin` keeps it further off. */
export function menuReference(
  measure: () => DOMRect,
  project: ProjectRect = (rect) => rect,
  margin = 0,
) {
  const getBoundingClientRect = () => spread(project(measure()), margin)
  return {
    getBoundingClientRect,
    getClientRects: () => [getBoundingClientRect()],
  }
}

/** A caret's rect, as far as a table around it shows it. */
function shownCaret(view: EditorView, pos: number) {
  const { left, right, top, bottom } = caretCoords(view, pos)
  return cutToTable(
    view,
    pos,
    new DOMRect(left, top, right - left, bottom - top),
  )
}

/** Around the text between two positions, as far as tables around them show it. */
export function rangeRect(view: EditorView, from: number, to = from) {
  const start = shownCaret(view, from)
  const end = from === to ? start : shownCaret(view, to)
  const left = Math.min(start.left, end.left)
  const top = Math.min(start.top, end.top)
  return new DOMRect(
    left,
    top,
    Math.max(start.right, end.right) - left,
    Math.max(start.bottom, end.bottom) - top,
  )
}

/** Around the selected cells, as far as they show, or the selected text. */
export function selectionRect(editor: Editor) {
  const cells = selectedCellsRect(editor)
  const { from, to } = editor.state.selection
  return cells ? DOMRect.fromRect(cells) : rangeRect(editor.view, from, to)
}
