import {
  COLUMN_MIN_WIDTH,
  type LineRange,
  MAX_TABLE_LINES,
  type TableCommand,
} from '#tiptap/table'

import type { ContentTarget, Growth } from './place-controls.js'

import { type Box, middleOf, overlap, type Point } from './box.js'
import {
  canMoveLines,
  type CellPlace,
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

/** A press on a control as it moves, and what it does as it lifts. */
export interface ContentDrag {
  readonly table: number
  readonly kind: DragKind
  readonly start: Point
  readonly point: Point
}

export interface TableSize {
  readonly rows: number
  readonly columns: number
}

export const sizeOf = (table: ScreenTable): TableSize => ({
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
  return kind ? { table: table.index, kind, start: point, point } : null
}

const movedBy = ({ start, point }: ContentDrag) => ({
  x: point.x - start.x,
  y: point.y - start.y,
})

/** Shrinking takes only empty lines at the end, and a dragged line counts from its half on. */
function countAfter(current: number, empty: number, dragged: number) {
  const least = Math.max(current - empty, 1)
  const most = Math.max(MAX_TABLE_LINES, current)
  return Math.min(Math.max(current + Math.round(dragged), least), most)
}

export const rowStep = (table: ScreenTable) =>
  Math.max(Math.min(table.rect.height / countOf(table, 'row'), 44), 14)

export const columnStep = (table: ScreenTable) =>
  Math.max(Math.min(table.rect.width / countOf(table, 'column'), 96), 28)

/** The size the table grows or shrinks to; null for another drag. */
export function grownSize(
  drag: ContentDrag,
  table: ScreenTable,
): TableSize | null {
  if (drag.kind.type !== 'grow') return null
  const { growth } = drag.kind
  const { rows, columns } = sizeOf(table)
  const moved = movedBy(drag)
  return {
    rows:
      growth === 'columns'
        ? rows
        : countAfter(rows, table.emptyRows, moved.y / rowStep(table)),
    columns:
      growth === 'rows'
        ? columns
        : countAfter(
            columns,
            table.emptyColumns,
            (moved.x * table.forward) / columnStep(table),
          ),
  }
}

/** The dragged column's width; null for another drag. */
export function resizedWidth(drag: ContentDrag, table: ScreenTable) {
  if (drag.kind.type !== 'resize') return null
  const width = drag.kind.from + movedBy(drag).x * table.forward
  return Math.max(Math.round(width), COLUMN_MIN_WIDTH)
}

/** The boundary the lifted lines land at, by the line after it; null where they stay or a merged cell is cut. */
export function landingEdge(drag: ContentDrag, table: ScreenTable) {
  if (drag.kind.type !== 'lines') return null
  const { range } = drag.kind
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

export function liftedRect(drag: ContentDrag, table: ScreenTable): Box | null {
  if (drag.kind.type !== 'lines') return null
  const { range } = drag.kind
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
  const { kind } = drag
  switch (kind.type) {
    case 'lines': {
      const target = landingEdge(drag, table)
      return target === null
        ? null
        : { type: 'moveLines', ...kind.range, target }
    }
    case 'grow': {
      const size = grownSize(drag, table)
      return !size || isSameSize(size, sizeOf(table))
        ? null
        : { type: 'setSize', ...size }
    }
    case 'resize': {
      const width = resizedWidth(drag, table)!
      return { type: 'resizeColumn', column: kind.column, width }
    }
    case 'extend':
      return {
        type: 'selectCells',
        from: kind.from,
        to: cellAt(table, drag.point),
      }
  }
}
