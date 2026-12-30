import type { Transaction } from '@tiptap/pm/state'

import { Fragment, type Node as PMNode } from '@tiptap/pm/model'
import { Selection, TextSelection } from '@tiptap/pm/state'
import {
  CellSelection,
  addColumn,
  addRow,
  type Rect,
  removeColumn,
  removeRow,
  tableNodeTypes,
  type TableRect,
} from '@tiptap/pm/tables'
import { Transform } from '@tiptap/pm/transform'

import {
  cellsIn,
  emptyLinesAtEnd,
  type HeaderFlags,
  hasRegularHeaders,
  headerFlags,
  isHeaderCell,
  isInHeader,
  joinedLines,
  lineCount,
  type LineRange,
  rectOfLines,
  type TableAxis,
  tableAt,
  type TableTarget,
} from './table-target.js'

export const MAX_TABLE_LINES = 50

/** False when the table does not take the edit, which leaves `tr` alone. */
type TableEdit = (tr: Transaction, table: TableTarget) => boolean

function inBounds(table: TableTarget, { axis, from, to }: LineRange) {
  return from >= 0 && from <= to && to < lineCount(table, axis)
}

/** On a transform of its own, as prosemirror-tables takes positions through every step before the edit. */
function editLine(
  tr: Transaction,
  { start, node, map }: TableTarget,
  edit: (tr: Transaction, table: TableRect, line: number) => unknown,
  line: number,
) {
  const own = new Transform(tr.doc)
  const shape = {
    left: 0,
    top: 0,
    right: map.width,
    bottom: map.height,
    tableStart: start,
    table: node,
    map,
  }
  edit(own as Transaction, shape, line)
  for (const step of own.steps) tr.step(step)
}

function setCellType(
  tr: Transaction,
  cells: readonly { pos: number; node: PMNode }[],
  isHeader: (index: number) => boolean,
) {
  const types = tableNodeTypes(tr.doc.type.schema)
  for (const [index, { pos, node }] of cells.entries()) {
    const type = isHeader(index) ? types.header_cell : types.cell
    if (node.type !== type) tr.setNodeMarkup(pos, type, node.attrs)
  }
}

function writeHeaders(tr: Transaction, index: number, flags: HeaderFlags) {
  const table = tableAt(tr.doc, index)
  if (!table) return
  const cells = cellsIn(table)
  setCellType(tr, cells, (at) => isInHeader(cells[at]!.rect, flags))
}

/** Keeps the header on the first row and column as the lines under it change. */
function keepingHeaders(edit: TableEdit): TableEdit {
  return (tr, table) => {
    const flags = hasRegularHeaders(table) ? headerFlags(table) : null
    if (!edit(tr, table)) return false
    if (flags) writeHeaders(tr, table.index, flags)
    return true
  }
}

/** `order` may leave lines out and repeat them; no cell may reach across its cuts. */
function writeOrder(
  tr: Transaction,
  { node, start, map }: TableTarget,
  axis: TableAxis,
  order: readonly number[],
) {
  if (axis === 'row') {
    const rows = order.map((row) => node.child(row))
    tr.replaceWith(start, start + node.content.size, rows)
    return
  }
  const rowStarts: number[] = []
  node.forEach((_row, offset) => rowStarts.push(start + offset + 1))
  for (let row = map.height - 1; row >= 0; row--) {
    const cells = order.flatMap((column) => {
      const offset = map.map[row * map.width + column]!
      const { top, left } = map.findCell(offset)
      const cell = node.nodeAt(offset)
      return cell && top === row && left === column ? [cell] : []
    })
    const from = rowStarts[row]!
    tr.replaceWith(
      from,
      from + node.child(row).content.size,
      Fragment.from(cells),
    )
  }
}

const linesUpTo = (count: number) => Array.from({ length: count }, (_, i) => i)

export function selectCells(rect: Rect): TableEdit {
  return (tr, { map, start }) => {
    const isInside =
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= map.height &&
      rect.right <= map.width &&
      rect.top < rect.bottom &&
      rect.left < rect.right
    if (!isInside) return false
    const cellAt = (row: number, column: number) =>
      start + map.map[row * map.width + column]!
    const selection = CellSelection.create(
      tr.doc,
      cellAt(rect.top, rect.left),
      cellAt(rect.bottom - 1, rect.right - 1),
    )
    tr.setSelection(selection as Selection)
    return true
  }
}

export function selectLines(range: LineRange): TableEdit {
  return (tr, table) =>
    inBounds(table, range) && selectCells(rectOfLines(table, range))(tr, table)
}

function selectLinesOf(tr: Transaction, index: number, range: LineRange) {
  const table = tableAt(tr.doc, index)
  if (table) selectLines(range)(tr, table)
}

function placeCaret(
  tr: Transaction,
  index: number,
  row: number,
  column: number,
) {
  const table = tableAt(tr.doc, index)
  if (!table) return
  const { map, start } = table
  const offset =
    map.map[
      Math.min(row, map.height - 1) * map.width +
        Math.min(column, map.width - 1)
    ]!
  tr.setSelection(TextSelection.near(tr.doc.resolve(start + offset + 1)))
}

/** The count of lines adds one at the end. */
export function insertLine(axis: TableAxis, at: number): TableEdit {
  return keepingHeaders((tr, table) => {
    if (at < 0 || at > lineCount(table, axis)) return false
    editLine(tr, table, axis === 'row' ? addRow : addColumn, at)
    placeCaret(
      tr,
      table.index,
      axis === 'row' ? at : 0,
      axis === 'row' ? 0 : at,
    )
    return true
  })
}

export function deleteTable(): TableEdit {
  return (tr, { pos, node }) => {
    const paragraph = tr.doc.type.schema.nodes['paragraph']
    const end = pos + node.nodeSize
    if (tr.doc.childCount === 1 && paragraph) {
      tr.replaceWith(pos, end, paragraph.create())
    } else {
      tr.delete(pos, end)
    }
    const near = Math.min(pos, tr.doc.content.size)
    tr.setSelection(Selection.near(tr.doc.resolve(near)))
    return true
  }
}

/** Deletes the table with its last line. */
export function deleteLines(range: LineRange): TableEdit {
  return (tr, table) => {
    if (!inBounds(table, range)) return false
    const { axis, from, to } = range
    if (to - from + 1 === lineCount(table, axis))
      return deleteTable()(tr, table)
    return keepingHeaders((edited, { index }) => {
      for (let line = to; line >= from; line--) {
        const current = tableAt(edited.doc, index)
        if (!current) return false
        editLine(
          edited,
          current,
          axis === 'row' ? removeRow : removeColumn,
          line,
        )
      }
      placeCaret(
        edited,
        index,
        axis === 'row' ? from : 0,
        axis === 'row' ? 0 : from,
      )
      return true
    })(tr, table)
  }
}

const cutsMergedCell = (
  table: TableTarget,
  axis: TableAxis,
  cuts: readonly number[],
) => {
  const joined = new Set(joinedLines(table, axis))
  return cuts.some((line) => joined.has(line))
}

/** Refused where a merged cell reaches across a cut. */
export function moveLines(range: LineRange, target: number): TableEdit {
  return keepingHeaders((tr, table) => {
    const { axis, from, to } = range
    const count = lineCount(table, axis)
    const stays = target >= from && target <= to + 1
    if (!inBounds(table, range) || target < 0 || target > count || stays) {
      return false
    }
    if (cutsMergedCell(table, axis, [from, to + 1, target])) return false
    const moved = linesUpTo(count).slice(from, to + 1)
    const rest = linesUpTo(count).filter((line) => line < from || line > to)
    const at = target > to ? target - moved.length : target
    writeOrder(tr, table, axis, [
      ...rest.slice(0, at),
      ...moved,
      ...rest.slice(at),
    ])
    selectLinesOf(tr, table.index, { axis, from: at, to: at + to - from })
    return true
  })
}

/** Selects the copies. */
export function duplicateLines(range: LineRange): TableEdit {
  return keepingHeaders((tr, table) => {
    const { axis, from, to } = range
    if (!inBounds(table, range)) return false
    if (cutsMergedCell(table, axis, [from, to + 1])) return false
    const lines = linesUpTo(lineCount(table, axis))
    writeOrder(tr, table, axis, [
      ...lines.slice(0, to + 1),
      ...lines.slice(from),
    ])
    const size = to - from + 1
    selectLinesOf(tr, table.index, { axis, from: from + size, to: to + size })
    return true
  })
}

function setLineCount(axis: TableAxis, count: number): TableEdit {
  return (tr, table) => {
    const current = lineCount(table, axis)
    const least = Math.max(1, current - emptyLinesAtEnd(table, axis))
    const most = Math.max(MAX_TABLE_LINES, current)
    const wanted = Math.min(Math.max(least, count), most)
    if (wanted < current) {
      return deleteLines({ axis, from: wanted, to: current - 1 })(tr, table)
    }
    for (let line = current; line < wanted; line++) {
      const grown = tableAt(tr.doc, table.index)
      if (!grown || !insertLine(axis, line)(tr, grown)) return false
    }
    return wanted > current
  }
}

/** Shrinking removes only empty lines at the end. */
export function setSize(size: { rows: number; columns: number }): TableEdit {
  return (tr, { index }) => {
    for (const [axis, count] of [
      ['row', size.rows],
      ['column', size.columns],
    ] as const) {
      const table = tableAt(tr.doc, index)
      if (table) setLineCount(axis, count)(tr, table)
    }
    return tr.docChanged
  }
}

export function clearCells(rect: Rect): TableEdit {
  return (tr, table) => {
    for (const { pos, node } of cellsIn(table, rect).toReversed()) {
      const empty = node.type.createAndFill()?.content
      if (empty && !node.content.eq(empty)) {
        tr.replaceWith(pos + 1, pos + 1 + node.content.size, empty)
      }
    }
    return tr.docChanged
  }
}

export function toggleHeaderLine(axis: TableAxis): TableEdit {
  return (tr, table) => {
    const flags = headerFlags(table)
    const next = { ...flags, [axis]: !flags[axis] }
    const line = rectOfLines(table, { axis, from: 0, to: 0 })
    const cells = cellsIn(table, line)
    setCellType(tr, cells, (at) => isInHeader(cells[at]!.rect, next))
    return tr.docChanged
  }
}

/** Plain cells when all of them are header cells. */
export function toggleHeaderCells(rect: Rect): TableEdit {
  return (tr, table) => {
    const cells = cellsIn(table, rect)
    const isOn = cells.every(({ node }) => isHeaderCell(node))
    setCellType(tr, cells, () => !isOn)
    return tr.docChanged
  }
}

export function colorCells(rect: Rect, color: string | null): TableEdit {
  return (tr, table) => {
    for (const { pos, node } of cellsIn(table, rect)) {
      if (node.attrs['background'] !== color) {
        tr.setNodeAttribute(pos, 'background', color)
      }
    }
    return tr.docChanged
  }
}

/** In CSS pixels; null lets the table share the room out itself. */
export function setColumnWidths(widths: readonly number[] | null): TableEdit {
  return (tr, table) => {
    if (widths && widths.length !== table.map.width) return false
    for (const { pos, node, rect } of cellsIn(table)) {
      const next =
        widths
          ?.slice(rect.left, rect.right)
          .map((width) => Math.round(width)) ?? null
      const previous = node.attrs['colwidth'] as number[] | null
      if (next?.join() !== previous?.join()) {
        tr.setNodeAttribute(pos, 'colwidth', next)
      }
    }
    return tr.docChanged
  }
}
