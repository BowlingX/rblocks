import type { ScreenTable } from '#tiptap/content-controls/content-screen.js'

interface TableShape extends Partial<ScreenTable> {
  /** Columns of 100 pixels. */
  columnCount?: number
  rowCount?: number
  rowHeight?: number
  top?: number
}

const edges = (count: number, from: number, step: number) =>
  Array.from({ length: count + 1 }, (_, index) => from + index * step)

/** A table as measured on screen: 3 columns of 100 and 4 rows of 40 pixels, from (100, 100). */
export function screenTable({
  columnCount = 3,
  rowCount = 4,
  rowHeight = 40,
  top = 100,
  forward = 1,
  ...table
}: TableShape = {}): ScreenTable {
  const [width, height] = [columnCount * 100, rowCount * rowHeight]
  const rect = { x: 100, y: top, width, height }
  const start = forward > 0 ? 100 : 100 + width
  return {
    id: 1,
    forward,
    rect,
    shown: rect,
    visible: { left: 100, right: 100 + width, bottom: top + height },
    columns: edges(columnCount, start, forward * 100),
    rows: edges(rowCount, top, rowHeight),
    joinedRows: [],
    joinedColumns: [],
    headerRow: true,
    headerColumn: false,
    emptyRows: 0,
    emptyColumns: 0,
    selection: null,
    ...table,
  }
}

export function cellsSelection(
  row: number,
  column: number,
  rows = 1,
  columns = 1,
): NonNullable<ScreenTable['selection']> {
  return {
    row,
    column,
    rows,
    columns,
    isCells: true,
    canMerge: rows * columns > 1,
    canSplit: false,
  }
}

/** A caret or text in one cell. */
export const caretSelection = (row: number, column: number) => ({
  ...cellsSelection(row, column),
  isCells: false,
})
