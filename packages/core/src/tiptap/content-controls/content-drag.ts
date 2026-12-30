import {
  allowedCount,
  type CellPlace,
  COLUMN_MIN_WIDTH,
  type LineRange,
  type TableCommand,
  type TableSize,
} from '#tiptap/table'

import type { ContentTarget, Growth } from './place-controls.js'

import { type Box, middleOf, overlap, type Point } from './box.js'
import {
  canMoveLines,
  cellAt,
  type ContentScreen,
  countOf,
  edgesOf,
  rectOfLines,
  type ScreenTable,
  selectionLines,
  tableAt,
} from './content-screen.js'

type DragKind =
  | { type: 'lines'; range: LineRange }
  | { type: 'grow'; growth: Growth }
  | { type: 'resize'; column: number; from: number }
  | { type: 'extend'; from: CellPlace }

interface Moved {
  readonly table: number
  readonly start: Point
  readonly point: Point
}

/** A press on a control as it moves, and what it does as it lifts. */
export type ContentDrag = Moved & DragKind

export type DragOf<T extends DragKind['type']> = Extract<
  ContentDrag,
  { type: T }
>

const sizeOf = (table: ScreenTable): TableSize => ({
  rows: countOf(table, 'row'),
  columns: countOf(table, 'column'),
})

const isSameSize = (a: TableSize, b: TableSize) =>
  a.rows === b.rows && a.columns === b.columns

function resizeOf(table: ScreenTable, column: number): DragKind {
  const [start, end] = [table.columns[column]!, table.columns[column + 1]!]
  return { type: 'resize', column, from: Math.abs(end - start) }
}

function extensionOf(table: ScreenTable, end: boolean): DragKind | null {
  const rows = selectionLines(table, 'row')
  const columns = selectionLines(table, 'column')
  if (!rows || !columns) return null
  const from = end
    ? { row: rows.from, column: columns.from }
    : { row: rows.to, column: columns.to }
  return { type: 'extend', from }
}

function kindOf(target: ContentTarget, table: ScreenTable): DragKind | null {
  switch (target.type) {
    case 'lines':
      return { type: 'lines', range: target.range }
    case 'grow':
      return { type: 'grow', growth: target.growth }
    case 'border':
      return resizeOf(table, target.column)
    case 'knob':
      return extensionOf(table, target.end)
    default:
      return null
  }
}

/** Null where the target only takes clicks. */
export function dragOf(
  target: ContentTarget,
  screen: ContentScreen,
  point: Point,
): ContentDrag | null {
  if (target.type === 'insert') return null
  const table = tableAt(screen, target.table)
  const kind = table && kindOf(target, table)
  return kind ? { table: table.id, start: point, point, ...kind } : null
}

const movedBy = ({ start, point }: Moved) => ({
  x: point.x - start.x,
  y: point.y - start.y,
})

/** A dragged line counts from its half on. */
const countAfter = (current: number, empty: number, dragged: number) =>
  allowedCount(current, empty, current + Math.round(dragged))

export const rowStep = (table: ScreenTable) =>
  Math.max(Math.min(table.rect.height / countOf(table, 'row'), 44), 14)

export const columnStep = (table: ScreenTable) =>
  Math.max(Math.min(table.rect.width / countOf(table, 'column'), 96), 28)

/** The size the table grows or shrinks to. */
export function grownSize(drag: DragOf<'grow'>, table: ScreenTable): TableSize {
  const { rows, columns } = sizeOf(table)
  const moved = movedBy(drag)
  return {
    rows:
      drag.growth === 'columns'
        ? rows
        : countAfter(rows, table.emptyRows, moved.y / rowStep(table)),
    columns:
      drag.growth === 'rows'
        ? columns
        : countAfter(
            columns,
            table.emptyColumns,
            (moved.x * table.forward) / columnStep(table),
          ),
  }
}

export function resizedWidth(drag: DragOf<'resize'>, table: ScreenTable) {
  const width = drag.from + movedBy(drag).x * table.forward
  return Math.max(Math.round(width), COLUMN_MIN_WIDTH)
}

/** The boundary the lifted lines land at, by the line after it; null where they stay or a merged cell is cut. */
export function landingEdge(drag: DragOf<'lines'>, table: ScreenTable) {
  const { range } = drag
  const lines = rectOfLines(table, range)
  if (!lines) return null
  // The middle of the lifted lines decides, wherever they were taken.
  const [middle, moved] = [middleOf(lines), movedBy(drag)]
  const at = range.axis === 'row' ? middle.y + moved.y : middle.x + moved.x
  const distances = edgesOf(table, range.axis).map((edge) =>
    Math.abs(edge - at),
  )
  const nearest = distances.indexOf(Math.min(...distances))
  return canMoveLines(table, range, nearest) ? nearest : null
}

export function liftedRect(
  drag: DragOf<'lines'>,
  table: ScreenTable,
): Box | null {
  const { range } = drag
  const whole = rectOfLines(table, range)
  const lines = whole && overlap(whole, table.shown)
  if (!lines) return null
  const moved = movedBy(drag)
  return range.axis === 'row'
    ? { ...lines, y: lines.y + moved.y }
    : { ...lines, x: lines.x + moved.x }
}

/** Null while the table stays as it is. */
export function dragCommand(
  drag: ContentDrag,
  screen: ContentScreen,
): TableCommand | null {
  const table = tableAt(screen, drag.table)
  if (!table) return null
  switch (drag.type) {
    case 'lines': {
      const target = landingEdge(drag, table)
      return target === null
        ? null
        : { type: 'moveLines', ...drag.range, target }
    }
    case 'grow': {
      const size = grownSize(drag, table)
      return isSameSize(size, sizeOf(table))
        ? null
        : { type: 'setSize', ...size }
    }
    case 'resize':
      return {
        type: 'resizeColumn',
        column: drag.column,
        width: resizedWidth(drag, table),
      }
    case 'extend':
      return {
        type: 'selectCells',
        from: drag.from,
        to: cellAt(table, drag.point),
      }
  }
}
