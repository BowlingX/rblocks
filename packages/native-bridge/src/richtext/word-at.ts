import type { FieldEditor } from './richtext-store.js'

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
