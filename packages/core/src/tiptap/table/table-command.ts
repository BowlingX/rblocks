import type { Editor } from '@tiptap/core'

import { mergeCells, type Rect, splitCell } from '@tiptap/pm/tables'
import * as z from 'zod'

import { liveEditor } from '#tiptap/toolbar-model/live-editor.js'

import { isCellColor } from './cell-color.js'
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
  selectedCells,
  selectedTable,
  tableAt,
  type TableTarget,
} from './table-target.js'

const lineSchema = z.int().min(0)
const axisSchema = z.enum(['row', 'column'])
const onLines = <T extends string>(type: T) =>
  z.strictObject({
    type: z.literal(type),
    axis: axisSchema,
    from: lineSchema,
    to: lineSchema,
  })
const cellSchema = z.strictObject({ row: lineSchema, column: lineSchema })

/** Merging, splitting, clearing, coloring and header cells work on the selected cells. */
export const tableCommandSchema = z.discriminatedUnion('type', [
  onLines('selectLines'),
  z.strictObject({
    type: z.literal('selectCells'),
    from: cellSchema,
    to: cellSchema,
  }),
  z.strictObject({
    type: z.literal('insertLine'),
    axis: axisSchema,
    at: lineSchema,
  }),
  onLines('deleteLines'),
  onLines('duplicateLines'),
  onLines('moveLines').extend({ target: lineSchema }),
  z.strictObject({
    type: z.literal('setSize'),
    rows: lineSchema,
    columns: lineSchema,
  }),
  z.strictObject({ type: z.literal('toggleHeader'), axis: axisSchema }),
  z.strictObject({ type: z.literal('toggleHeaderCells') }),
  z.strictObject({ type: z.literal('mergeCells') }),
  z.strictObject({ type: z.literal('splitCell') }),
  z.strictObject({ type: z.literal('clearCells') }),
  z.strictObject({
    type: z.literal('colorCells'),
    color: z.string().refine(isCellColor).nullable(),
  }),
  z.strictObject({
    type: z.literal('resizeColumn'),
    column: lineSchema,
    width: z.number().min(0),
  }),
  z.strictObject({ type: z.literal('distributeColumns') }),
  z.strictObject({ type: z.literal('fitColumns') }),
  z.strictObject({ type: z.literal('deleteTable') }),
])

export type TableCommand = z.infer<typeof tableCommandSchema>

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

/** The selection's table without an `index`. */
function contextOf(editor: Editor | null, index?: number): TableContext | null {
  const live = liveEditor(editor)
  if (!live) return null
  const { state } = live
  const table =
    index === undefined ? selectedTable(state) : tableAt(state.doc, index)
  return table && { editor: live, table }
}

/**
 * Runs on the selection's table without an `index`. False where there is none or
 * it refuses, such as a move that would cut a merged cell.
 */
export function runTableCommand(
  editor: Editor | null,
  command: TableCommand,
  index?: number,
): boolean {
  const context = contextOf(editor, index)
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
  index: number,
  resize: ColumnWidth | null,
): boolean {
  const context = contextOf(editor, index)
  if (!context) return false
  const widths = resize && resized(context, resize)
  if (resize && !widths) return false
  return showColumnWidths(context.editor.view, context.table, widths)
}
