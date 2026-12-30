import type { Node as PMNode } from '@tiptap/pm/model'
import type { EditorState } from '@tiptap/pm/state'

import {
  CellSelection,
  TableMap,
  cellAround,
  columnIsHeader,
  type Rect,
  rowIsHeader,
} from '@tiptap/pm/tables'

import { getOrCreate } from '#utils/get-or-create.js'

import { TABLE_NODE_NAME } from './table-name.js'

export type TableAxis = 'row' | 'column'

/** A table by the index of its block in the document. */
export interface TableTarget {
  readonly index: number
  readonly pos: number
  /** The position its map's offsets count from. */
  readonly start: number
  readonly node: PMNode
  readonly map: TableMap
}

/** Both ends included. */
export interface LineRange {
  readonly axis: TableAxis
  readonly from: number
  readonly to: number
}

export interface TableSize {
  readonly rows: number
  readonly columns: number
}

export interface HeaderFlags {
  readonly row: boolean
  readonly column: boolean
}

interface TableCell {
  /** From the table's start. */
  readonly offset: number
  readonly node: PMNode
  readonly rect: Rect
}

const cellsByTable = new WeakMap<PMNode, readonly TableCell[]>()

/** The index after the last entry of the cell at `from`. */
function reach(line: readonly number[], from: number) {
  let to = from
  while (line[to] === line[from] && to < line.length) to++
  return to
}

function readCells(table: PMNode): TableCell[] {
  const { map, width, height } = TableMap.get(table)
  const seen = new Set<number>()
  return map.flatMap((offset, index) => {
    const node = seen.has(offset) ? null : table.nodeAt(offset)
    seen.add(offset)
    if (!node) return []
    const [top, left] = [Math.floor(index / width), index % width]
    const row = map.slice(top * width, (top + 1) * width)
    let bottom = top + 1
    while (bottom < height && map[bottom * width + left] === offset) bottom++
    const rect = { top, left, bottom, right: reach(row, left) }
    return [{ offset, node, rect }]
  })
}

/** In reading order, read once per table node. */
function cellsOf({ node }: Pick<TableTarget, 'node'>) {
  return getOrCreate(cellsByTable, node, () => readCells(node))
}

function targetOf(node: PMNode, pos: number, index: number) {
  return { index, pos, start: pos + 1, node, map: TableMap.get(node) }
}

export function tableAt(doc: PMNode, index: number): TableTarget | null {
  const node = doc.maybeChild(index)
  if (node?.type.name !== TABLE_NODE_NAME) return null
  return targetOf(node, doc.resolve(0).posAtIndex(index), index)
}

export function tablesIn(doc: PMNode): TableTarget[] {
  const tables: TableTarget[] = []
  doc.forEach((node, pos, index) => {
    if (node.type.name === TABLE_NODE_NAME) {
      tables.push(targetOf(node, pos, index))
    }
  })
  return tables
}

/** Null while the selection is outside a table. */
export function selectedTable({ doc, selection }: EditorState) {
  return selection.$from.depth > 0
    ? tableAt(doc, selection.$from.index(0))
    : null
}

/** Those of a cell selection, else the caret's one. */
export function selectedCells(
  { selection }: EditorState,
  table: TableTarget,
): Rect | null {
  const end = table.pos + table.node.nodeSize
  if (selection.from <= table.pos || selection.to >= end) return null
  if (selection instanceof CellSelection) {
    return table.map.rectBetween(
      selection.$anchorCell.pos - table.start,
      selection.$headCell.pos - table.start,
    )
  }
  const cell = cellAround(selection.$from)
  return cell ? table.map.findCell(cell.pos - table.start) : null
}

/** Those that start in `rect`, by default all. */
export function cellsIn(table: TableTarget, rect?: Rect) {
  const cells = cellsOf(table)
  const inside = rect
    ? cells.filter(
        ({ rect: { top, left } }) =>
          top >= rect.top &&
          top < rect.bottom &&
          left >= rect.left &&
          left < rect.right,
      )
    : cells
  return inside.map(({ offset, node, rect: area }) => ({
    pos: table.start + offset,
    node,
    rect: area,
  }))
}

export function lineCount({ map }: TableTarget, axis: TableAxis) {
  return axis === 'row' ? map.height : map.width
}

export function rectOfLines(
  { map }: TableTarget,
  { axis, from, to }: LineRange,
): Rect {
  return axis === 'row'
    ? { left: 0, right: map.width, top: from, bottom: to + 1 }
    : { left: from, right: to + 1, top: 0, bottom: map.height }
}

const linesOf = ({ rect }: TableCell, axis: TableAxis) =>
  axis === 'row'
    ? { from: rect.top, to: rect.bottom }
    : { from: rect.left, to: rect.right }

/** The boundaries merged cells reach across, by the line after each: no line moves or is copied there. */
export function joinedLines(table: TableTarget, axis: TableAxis) {
  const joined = new Set<number>()
  for (const cell of cellsOf(table)) {
    const { from, to } = linesOf(cell, axis)
    for (let line = from + 1; line < to; line++) joined.add(line)
  }
  return [...joined].toSorted((a, b) => a - b)
}

export function isHeaderCell({ type }: PMNode) {
  return type.spec['tableRole'] === 'header_cell'
}

function isEmptyCell(cell: PMNode) {
  return (
    cell.childCount === 1 &&
    cell.firstChild?.isTextblock === true &&
    cell.firstChild.content.size === 0
  )
}

/** A table of one line that is all header has it along that line alone. */
export function headerFlags({ map, node }: TableTarget): HeaderFlags {
  const row = rowIsHeader(map, node, 0)
  const column = columnIsHeader(map, node, 0)
  if (!row || !column) return { row, column }
  return { row: map.width > 1 || map.height === 1, column: map.height > 1 }
}

/** Whether every header cell lies in the header row or column. */
export function hasRegularHeaders(table: TableTarget) {
  const flags = headerFlags(table)
  return cellsIn(table).every(
    ({ node, rect }) => isHeaderCell(node) === isInHeader(rect, flags),
  )
}

export function isInHeader(rect: Rect, flags: HeaderFlags) {
  return (flags.row && rect.top === 0) || (flags.column && rect.left === 0)
}

/** Counts lines that hold nothing and no part of a merged cell. */
export function emptyLinesAtEnd(table: TableTarget, axis: TableAxis) {
  let end = 0
  for (const cell of cellsOf(table)) {
    const { from, to } = linesOf(cell, axis)
    if (to - from > 1 || !isEmptyCell(cell.node)) end = Math.max(end, to)
  }
  return lineCount(table, axis) - end
}
