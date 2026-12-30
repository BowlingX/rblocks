import type { Editor } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'

import { caretCoords } from '#tiptap/caret-coords.js'
import { selectedCellsRect } from '#tiptap/table'

/** Takes a rect from the client coordinates of the editor's document to those of the menu's. */
export type ProjectRect = (rect: DOMRect) => DOMRect

/** For an editor in `iframe`, which its document draws at `getScale()`. */
export function frameProjection(
  iframe: Element,
  getScale: () => number,
): ProjectRect {
  return ({ x, y, width, height }) => {
    const frame = iframe.getBoundingClientRect()
    const scale = getScale()
    return new DOMRect(
      frame.left + x * scale,
      frame.top + y * scale,
      width * scale,
      height * scale,
    )
  }
}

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

/** Around the text between two positions. */
export function rangeRect(view: EditorView, from: number, to = from) {
  const start = caretCoords(view, from)
  const end = from === to ? start : caretCoords(view, to)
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
