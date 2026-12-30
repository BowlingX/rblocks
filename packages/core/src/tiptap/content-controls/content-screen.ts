import type { Editor } from '@tiptap/core'

import { isEqual } from 'es-toolkit'

import { blockIds, type BlockGeometry, measureBlocks } from '#tiptap/blocks'
import {
  canCopy,
  canMove,
  type CellPlace,
  type LineRange,
  measureTables,
  type TableAxis,
  type TableGeometry,
  type TableSize,
} from '#tiptap/table'

import {
  type Box,
  boxBetween,
  type Forward,
  overlap,
  type Point,
} from './box.js'

export interface ScreenTable extends TableGeometry {
  readonly forward: Forward
  readonly rect: Box
  /** The part of `rect` that shows. */
  readonly shown: Box
}

/** The edited field's blocks and tables in the coordinates of its controls. */
export interface ContentScreen {
  readonly blocks: readonly BlockGeometry[]
  readonly tables: readonly ScreenTable[]
  /** By its id. */
  readonly caretBlock: number | null
}

const last = (edges: readonly number[]) => edges.at(-1)!

function screenTable(table: TableGeometry, { x, y }: Point): ScreenTable {
  const columns = table.columns.map((edge) => edge + x)
  const rows = table.rows.map((edge) => edge + y)
  const { left, right, bottom } = table.visible
  const visible = { left: left + x, right: right + x, bottom: bottom + y }
  const rect = boxBetween(
    { x: columns[0]!, y: rows[0]! },
    { x: last(columns), y: last(rows) },
  )
  const shown = overlap(rect, {
    ...rect,
    x: visible.left,
    width: visible.right - visible.left,
  })
  return {
    ...table,
    columns,
    rows,
    visible,
    forward: last(columns) < columns[0]! ? -1 : 1,
    rect,
    shown: shown ?? { ...rect, width: 0 },
  }
}

function movedBlock(
  { rect, ...block }: BlockGeometry,
  { x, y }: Point,
): BlockGeometry {
  return { ...block, rect: { ...rect, x: rect.x + x, y: rect.y + y } }
}

function blocksOn(editor: Editor, origin: Point) {
  const { $from } = editor.state.selection
  return {
    blocks: measureBlocks(editor).map((block) => movedBlock(block, origin)),
    caretBlock: $from.depth > 0 ? blockIds(editor)[$from.index(0)]! : null,
  }
}

const NO_BLOCKS = { blocks: [], caretBlock: null }

/**
 * Moves everything by `origin`, the editor's document in the controls'
 * coordinates. Only the + beside a block needs `withBlocks`.
 */
export function measureScreen(
  editor: Editor,
  origin: Point,
  withBlocks = false,
): ContentScreen {
  return {
    ...(withBlocks ? blocksOn(editor, origin) : NO_BLOCKS),
    tables: measureTables(editor).map((table) => screenTable(table, origin)),
  }
}

export const blockAt = ({ blocks }: ContentScreen, id: number) =>
  blocks.find((block) => block.id === id)

export const tableAt = ({ tables }: ContentScreen, id: number) =>
  tables.find((table) => table.id === id)

export const selectedTable = ({ tables }: ContentScreen) =>
  tables.find((table) => table.selection)

const deselected = (table: ScreenTable): ScreenTable => ({
  ...table,
  selection: null,
})

/** The same without what follows the selection. */
export const unselected = (screen: ContentScreen): ContentScreen => ({
  ...screen,
  tables: screen.tables.map(deselected),
  caretBlock: null,
})

export const edgesOf = (table: TableGeometry, axis: TableAxis) =>
  axis === 'row' ? table.rows : table.columns

export const countOf = (table: TableGeometry, axis: TableAxis) =>
  edgesOf(table, axis).length - 1

export const sizeOf = (table: TableGeometry): TableSize => ({
  rows: countOf(table, 'row'),
  columns: countOf(table, 'column'),
})

/** A table while it has as many lines as before; someone else may add or remove some. */
export function tableOfSize(
  screen: ContentScreen,
  id: number,
  size: TableSize,
) {
  const table = tableAt(screen, id)
  return table && isEqual(sizeOf(table), size) ? table : undefined
}

/** Null for lines the table does not have. */
export function rectOfLines(
  table: ScreenTable,
  { axis, from, to }: LineRange,
): Box | null {
  const edges = edgesOf(table, axis)
  const [start, end] = [edges[from], edges[to + 1]]
  if (start === undefined || end === undefined) return null
  const { rect } = table
  return axis === 'row'
    ? { ...rect, y: start, height: end - start }
    : { ...rect, x: Math.min(start, end), width: Math.abs(end - start) }
}

/** The part that shows; null while nothing of the table is selected or it is out of view. */
export function selectionRect(table: ScreenTable): Box | null {
  if (!table.selection) return null
  const { row, column, rows, columns } = table.selection
  const [right, bottom] = [
    table.columns[column + columns],
    table.rows[row + rows],
  ]
  if (right === undefined || bottom === undefined) return null
  return overlap(
    boxBetween(
      { x: table.columns[column]!, y: table.rows[row]! },
      { x: right, y: bottom },
    ),
    table.shown,
  )
}

/** Else the nearest one. */
function lineAt(table: ScreenTable, axis: TableAxis, at: number) {
  const forward = axis === 'column' ? table.forward : 1
  const edges = edgesOf(table, axis)
  const next = edges.findIndex(
    (edge, index) => index > 0 && at * forward < edge * forward,
  )
  return next < 0 ? countOf(table, axis) - 1 : next - 1
}

export function cellAt(table: ScreenTable, { x, y }: Point): CellPlace {
  return { row: lineAt(table, 'row', y), column: lineAt(table, 'column', x) }
}

/** The selection's lines along one axis; null while nothing is selected. */
export function selectionLines(
  { selection }: TableGeometry,
  axis: TableAxis,
): LineRange | null {
  if (!selection) return null
  const { row, column, rows, columns } = selection
  return axis === 'row'
    ? { axis, from: row, to: row + rows - 1 }
    : { axis, from: column, to: column + columns - 1 }
}

/** Null while the selection covers no line whole. */
export function selectedLines(table: TableGeometry): LineRange | null {
  const { selection } = table
  if (!selection?.isCells) return null
  if (selection.columns === countOf(table, 'column')) {
    return selectionLines(table, 'row')
  }
  return selection.rows === countOf(table, 'row')
    ? selectionLines(table, 'column')
    : null
}

const joinedOf = (table: TableGeometry, axis: TableAxis) =>
  axis === 'row' ? table.joinedRows : table.joinedColumns

export const canMoveLines = (
  table: TableGeometry,
  range: LineRange,
  target: number,
) =>
  canMove(
    joinedOf(table, range.axis),
    countOf(table, range.axis),
    range,
    target,
  )

export const canCopyLines = (table: TableGeometry, range: LineRange) =>
  canCopy(joinedOf(table, range.axis), range)
