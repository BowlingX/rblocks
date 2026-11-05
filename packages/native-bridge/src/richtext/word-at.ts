import type { Point } from '#protocol'

import type { FieldEditor } from './richtext-store.js'

import { containsPoint } from './geometry.js'
import { rangeRect } from './selection-rect.js'

type EditorDocument = FieldEditor['state']['doc']

const WORD = /[\p{L}\p{N}_'’-]/u

const LEAF_TEXT = '￼'

/** The word around a document position as a range, or the position itself between words and outside text. */
export function wordAt(doc: EditorDocument, pos: number) {
  const $pos = doc.resolve(pos)
  const { parent } = $pos
  if (!parent.isTextblock) return { from: pos, to: pos }
  const text = parent.textBetween(0, parent.content.size, '\n', LEAF_TEXT)
  let start = $pos.parentOffset
  let end = start
  while (start > 0 && WORD.test(text[start - 1]!)) start--
  while (end < text.length && WORD.test(text[end]!)) end++
  const base = $pos.start()
  return { from: base + start, to: base + end }
}

/** The word under `point`, else the caret nearest it, as past a line's end, or `point` itself off the text. */
export function wordAtPoint(editor: FieldEditor, point: Point) {
  const pos = editor.view.posAtCoords({ left: point.x, top: point.y })?.pos
  if (pos === undefined) return point
  const word = wordAt(editor.state.doc, pos)
  const box = word.from < word.to && rangeRect(editor, word.from, word.to)
  return box && containsPoint(box, point) ? word : pos
}
