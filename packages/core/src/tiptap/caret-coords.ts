import type { EditorView } from '@tiptap/pm/view'

import { isRightToLeft } from '#utils/is-right-to-left.js'

/** `coordsAtPos`, or the edge of the character before `pos` where WebKit measures nothing, at the end of right-to-left text. */
export function caretCoords(view: EditorView, pos: number) {
  const coords = view.coordsAtPos(pos)
  if (coords.bottom > coords.top) return coords
  const { node, offset } = view.domAtPos(pos, -1)
  if (node.nodeType !== Node.TEXT_NODE || !node.parentElement || offset === 0) {
    return coords
  }
  const range = node.ownerDocument!.createRange()
  range.setStart(node, offset - 1)
  range.setEnd(node, offset)
  const { left, right, top, bottom } = range.getBoundingClientRect()
  const x = isRightToLeft(node.parentElement) ? left : right
  return { left: x, right: x, top, bottom }
}
