import type { Editor } from '@tiptap/core'

import { mergeCells, type Rect, splitCell } from '@tiptap/pm/tables'

import { blockIndex } from '#tiptap/blocks/block-ids.js'
import { liveEditor } from '#tiptap/toolbar-model/live-editor.js'

import { COLUMN_MIN_WIDTH } from './table-columns.js'
import {
  clearCells,
  colorCells,
  deleteLines,
  deleteTable,
  duplicateLines,
  insertLine,
  moveLines,
  selectCells,
  selectLines,
  setColumnWidths,
  setSize,
  toggleHeaderCells,
  toggleHeaderLine,
} from './table-edits.js'
import {
  showColumnWidths,
  shownColumnWidths,
  showLastColumn,
} from './table-resize.js'
import {
  type LineRange,
  selectedCells,
  selectedTable,
  type TableAxis,
  tableAt,
  type TableSize,
  type TableTarget,
} from './table-target.js'

export interface CellPlace {
  readonly row: number
  readonly column: number
}

type LinesCommand = 'selectLines' | 'deleteLines' | 'duplicateLines'

type PlainCommand =
  | 'toggleHeaderCells'
  | 'mergeCells'
  | 'splitCell'
  | 'clearCells'
  | 'distributeColumns'
  | 'fitColumns'
  | 'deleteTable'

/** Merging, splitting, clearing, coloring and header cells work on the selected cells. */
export type TableCommand =
  | { readonly type: PlainCommand }
  | ({ readonly type: LinesCommand } & LineRange)
  | ({ readonly type: 'moveLines'; readonly target: number } & LineRange)
  | {
      readonly type: 'selectCells'
      readonly from: CellPlace
      readonly to: CellPlace
    }
  | {
      readonly type: 'insertLine'
      readonly axis: TableAxis
      readonly at: number
    }
  | ({ readonly type: 'setSize' } & TableSize)
  | { readonly type: 'toggleHeader'; readonly axis: TableAxis }
  | { readonly type: 'colorCells'; readonly color: string | null }
  | {
      readonly type: 'resizeColumn'
      readonly column: number
      readonly width: number
    }

type CommandOf<T extends TableCommand['type']> = Extract<
  TableCommand,
  { type: T }
>

type Edit = ReturnType<typeof deleteTable>

interface TableContext {
  readonly editor: Editor
  readonly table: TableTarget
}

function run({ editor, table }: TableContext, edit: Edit) {
  const { tr } = editor.state
  if (!edit(tr, table)) return false
  editor.view.dispatch(tr)
  return true
}

function onCells(context: TableContext, edit: (rect: Rect) => Edit) {
  const rect = selectedCells(context.editor.state, context.table)
  return rect ? run(context, edit(rect)) : false
}

function rectBetween(
  { from, to }: CommandOf<'selectCells'>,
  { map }: TableTarget,
): Rect {
  return {
    top: Math.min(from.row, to.row),
    left: Math.min(from.column, to.column),
    bottom: Math.min(Math.max(from.row, to.row) + 1, map.height),
    right: Math.min(Math.max(from.column, to.column) + 1, map.width),
  }
}

/** Scrolls to the columns the edit adds. */
function runAtEnd(context: TableContext, edit: Edit, addsColumns: boolean) {
  const ran = run(context, edit)
  if (ran && addsColumns) showLastColumn(context.editor.view, context.table)
  return ran
}

interface ColumnWidth {
  readonly column: number
  readonly width: number
}

/** Null where the table has no such column. */
function resized(
  { editor, table }: TableContext,
  { column, width }: ColumnWidth,
) {
  const widths = shownColumnWidths(editor.view, table)
  if (!widths || column >= widths.length) return null
  return widths.with(column, Math.max(COLUMN_MIN_WIDTH, width))
}

/** A width stored already only ends its preview. */
function resizeColumn(context: TableContext, resize: ColumnWidth) {
  const widths = resized(context, resize)
  if (!widths) return false
  return (
    run(context, setColumnWidths(widths)) ||
    showColumnWidths(context.editor.view, context.table, null)
  )
}

function distributeColumns(context: TableContext) {
  const widths = shownColumnWidths(context.editor.view, context.table)
  if (!widths) return false
  const even = widths.reduce((sum, width) => sum + width, 0) / widths.length
  return run(context, setColumnWidths(widths.map(() => even)))
}

const RUNNERS: {
  readonly [T in TableCommand['type']]: (
    context: TableContext,
    command: CommandOf<T>,
  ) => boolean
} = {
  selectLines: (context, range) => run(context, selectLines(range)),
  selectCells: (context, command) =>
    run(context, selectCells(rectBetween(command, context.table))),
  insertLine: (context, { axis, at }) =>
    runAtEnd(
      context,
      insertLine(axis, at),
      axis === 'column' && at === context.table.map.width,
    ),
  deleteLines: (context, range) => run(context, deleteLines(range)),
  duplicateLines: (context, range) => run(context, duplicateLines(range)),
  moveLines: (context, { target, ...range }) =>
    run(context, moveLines(range, target)),
  setSize: (context, size) =>
    runAtEnd(context, setSize(size), size.columns > context.table.map.width),
  toggleHeader: (context, { axis }) => run(context, toggleHeaderLine(axis)),
  toggleHeaderCells: (context) => onCells(context, toggleHeaderCells),
  mergeCells: ({ editor }) => mergeCells(editor.state, editor.view.dispatch),
  splitCell: ({ editor }) => splitCell(editor.state, editor.view.dispatch),
  clearCells: (context) => onCells(context, clearCells),
  colorCells: (context, { color }) =>
    onCells(context, (rect) => colorCells(rect, color)),
  resizeColumn,
  distributeColumns,
  fitColumns: (context) => run(context, setColumnWidths(null)),
  deleteTable: (context) => run(context, deleteTable()),
}

function tableOf(editor: Editor, id: number) {
  const index = blockIndex(editor, id)
  return index === undefined ? null : tableAt(editor.state.doc, index)
}

/** The selection's table without an `id`. */
function contextOf(editor: Editor | null, id?: number): TableContext | null {
  const live = liveEditor(editor)
  if (!live) return null
  const table = id === undefined ? selectedTable(live.state) : tableOf(live, id)
  return table && { editor: live, table }
}

/**
 * Runs on the selection's table without the `id` of one. False where there is none or
 * it refuses, such as a move that would cut a merged cell.
 */
export function runTableCommand(
  editor: Editor | null,
  command: TableCommand,
  id?: number,
): boolean {
  const context = contextOf(editor, id)
  if (!context) return false
  const runner = RUNNERS[command.type] as (
    context: TableContext,
    command: TableCommand,
  ) => boolean
  return runner(context, command)
}

/** Without storing the width; null shows the stored ones. */
export function previewColumn(
  editor: Editor | null,
  id: number,
  resize: ColumnWidth | null,
): boolean {
  const context = contextOf(editor, id)
  if (!context) return false
  const widths = resize && resized(context, resize)
  if (resize && !widths) return false
  return showColumnWidths(context.editor.view, context.table, widths)
}
