import type { ResolvedPos } from '@tiptap/pm/model'
import type { EditorView } from '@tiptap/pm/view'

import { keydownHandler } from '@tiptap/pm/keymap'
import { type Command, Selection, TextSelection } from '@tiptap/pm/state'
import { cellAround, CellSelection, nextCell } from '@tiptap/pm/tables'

import { isTableRightToLeft } from './table-resize.js'
import { selectedTable } from './table-target.js'

type Side = 'left' | 'right'

/** Whether the caret's textblock is the cell's last on the way `forward`. */
function endsCell($head: ResolvedPos, $cell: ResolvedPos, forward: boolean) {
  for (let depth = $head.depth - 1; depth > $cell.depth; depth--) {
    const last = forward ? $head.node(depth).childCount - 1 : 0
    if ($head.index(depth) !== last) return false
  }
  return true
}

type Step = 1 | -1

/** Null past the last column. */
function cellsTo($anchorCell: ResolvedPos, $cell: ResolvedPos, step: Step) {
  const $next = nextCell($cell, 'horiz', step)
  return $next && new CellSelection($anchorCell, $next)
}

function textBeside(
  { $head, $anchor }: Selection,
  step: Step,
  extend: boolean,
) {
  const $cell = cellAround($head)
  if (extend && $cell && endsCell($head, $cell, step === 1)) {
    return cellsTo($cell, $cell, step)
  }
  const beyond = step === 1 ? $head.after() : $head.before()
  const near = Selection.near($head.doc.resolve(beyond), step)
  return extend ? TextSelection.between($anchor, near.$head) : near
}

/** `extend` is Shift. */
function selectionBeside(selection: Selection, step: Step, extend: boolean) {
  if (!(selection instanceof CellSelection)) {
    return textBeside(selection, step, extend)
  }
  const { $anchorCell, $headCell } = selection
  return extend
    ? cellsTo($anchorCell, $headCell, step)
    : Selection.near($headCell, step)
}

function leavesText(selection: Selection, view: EditorView, side: Side) {
  return (
    selection instanceof CellSelection ||
    (selection instanceof TextSelection && view.endOfTextblock(side))
  )
}

function arrow(side: Side, extend: boolean): Command {
  return (state, dispatch, view) => {
    const table = selectedTable(state)
    if (!view || !table || !isTableRightToLeft(view, table)) return false
    const { selection } = state
    if (!leavesText(selection, view, side)) return false
    const next = selectionBeside(selection, side === 'left' ? 1 : -1, extend)
    if (next) dispatch?.(state.tr.setSelection(next).scrollIntoView())
    return true
  }
}

/** prosemirror-tables' own keys take left for the previous column. */
export const handleRightToLeftKeys = keydownHandler({
  ArrowLeft: arrow('left', false),
  ArrowRight: arrow('right', false),
  'Shift-ArrowLeft': arrow('left', true),
  'Shift-ArrowRight': arrow('right', true),
})
