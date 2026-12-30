import type { Editor } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'

import { mergeCells, splitCell, CellSelection } from '@tiptap/pm/tables'

import { blockIds } from '#tiptap/blocks/block-ids.js'

import { columnEdges, filled, tableElements } from './table-resize.js'
import {
  emptyLinesAtEnd,
  headerFlags,
  joinedLines,
  selectedCells,
  tablesIn,
  type TableTarget,
} from './table-target.js'

interface SelectedCells {
  readonly row: number
  readonly column: number
  readonly rows: number
  readonly columns: number
  /** False for a caret or text in a cell. */
  readonly isCells: boolean
  readonly canMerge: boolean
  readonly canSplit: boolean
}

/** In its document's client coordinates. */
export interface TableGeometry {
  /** Its block's. */
  readonly id: number
  /** What shows of a table that scrolls sideways; `bottom` includes its scroll bar. */
  readonly visible: { left: number; right: number; bottom: number }
  /** Both edges included, descending in a table from right to left. */
  readonly columns: readonly number[]
  /** Both edges included. */
  readonly rows: readonly number[]
  /** The boundaries merged cells reach across, each by the line after it. */
  readonly joinedRows: readonly number[]
  readonly joinedColumns: readonly number[]
  readonly headerRow: boolean
  readonly headerColumn: boolean
  /** At the table's end. */
  readonly emptyRows: number
  readonly emptyColumns: number
  readonly selection: SelectedCells | null
}

function rowEdges({ table }: { table: HTMLTableElement }, count: number) {
  const { top, bottom } = table.getBoundingClientRect()
  const edges = Array.from<number | undefined>({ length: count + 1 })
  edges[0] = top
  for (const [index, row] of [...table.rows].entries()) {
    if (index < count) edges[index + 1] = row.getBoundingClientRect().bottom
  }
  edges[count] = bottom
  return filled(edges)
}

function selectionIn(
  { state }: Editor,
  table: TableTarget,
): SelectedCells | null {
  const rect = selectedCells(state, table)
  return (
    rect && {
      row: rect.top,
      column: rect.left,
      rows: rect.bottom - rect.top,
      columns: rect.right - rect.left,
      isCells: state.selection instanceof CellSelection,
      canMerge: mergeCells(state),
      canSplit: splitCell(state),
    }
  )
}

function geometryOf(editor: Editor, table: TableTarget): TableGeometry[] {
  const elements = tableElements(editor.view, table)
  const columns = columnEdges(editor.view, table)
  if (!elements || !columns) return []
  const { left, right, bottom } = elements.wrapper.getBoundingClientRect()
  const headers = headerFlags(table)
  return [
    {
      id: blockIds(editor)[table.index]!,
      visible: { left, right, bottom },
      columns,
      rows: rowEdges(elements, table.map.height),
      joinedRows: joinedLines(table, 'row'),
      joinedColumns: joinedLines(table, 'column'),
      headerRow: headers.row,
      headerColumn: headers.column,
      emptyRows: emptyLinesAtEnd(table, 'row'),
      emptyColumns: emptyLinesAtEnd(table, 'column'),
      selection: selectionIn(editor, table),
    },
  ]
}

/** What scrolls the table with an `id` sideways. */
export function tableScroller(editor: Editor, id: number) {
  const ids = blockIds(editor)
  const table = tablesIn(editor.state.doc).find(
    ({ index }) => ids[index] === id,
  )
  return (table && tableElements(editor.view, table)?.wrapper) ?? null
}

/** Cuts a rect of text in a table to what shows of the table. */
export function cutToTable(view: EditorView, pos: number, rect: DOMRect) {
  const { node } = view.domAtPos(pos)
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement
  const wrapper = element?.closest('.tableWrapper')
  if (!wrapper) return rect
  const shown = wrapper.getBoundingClientRect()
  const keep = (x: number) => Math.min(Math.max(x, shown.left), shown.right)
  const left = keep(rect.left)
  return new DOMRect(left, rect.top, keep(rect.right) - left, rect.height)
}

/** In client coordinates; null while no cells are selected. */
export function selectedCellsRect(editor: Editor) {
  const { selection, doc } = editor.state
  if (!(selection instanceof CellSelection)) return null
  const table = tablesIn(doc).find((each) => selectedCells(editor.state, each))
  const [shown] = table ? geometryOf(editor, table) : []
  if (!shown?.selection) return null
  const { row, column, rows, columns } = shown.selection
  const sides = [shown.columns[column]!, shown.columns[column + columns]!]
  const left = Math.max(Math.min(...sides), shown.visible.left)
  const right = Math.min(Math.max(...sides), shown.visible.right)
  const top = shown.rows[row]!
  return {
    x: left,
    y: top,
    width: Math.max(right - left, 1),
    height: shown.rows[row + rows]! - top,
  }
}

export function measureTables(editor: Editor): TableGeometry[] {
  return tablesIn(editor.state.doc).flatMap((table) =>
    geometryOf(editor, table),
  )
}
