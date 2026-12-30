import type { EditorView } from '@tiptap/pm/view'

import { updateColumnsOnResize } from '@tiptap/pm/tables'

import { isRightToLeft } from '#utils/is-right-to-left.js'

import { COLUMN_AUTO_WIDTH } from './table-columns.js'
import { cellsIn, type TableTarget } from './table-target.js'

interface TableElements {
  readonly wrapper: HTMLElement
  readonly table: HTMLTableElement
}

export function tableElements(
  view: EditorView,
  { pos }: Pick<TableTarget, 'pos'>,
): TableElements | null {
  const wrapper = view.nodeDOM(pos) as HTMLElement | null
  const table = wrapper?.querySelector('table')
  return wrapper && table ? { wrapper, table } : null
}

export function isTableRightToLeft(view: EditorView, target: TableTarget) {
  const table = tableElements(view, target)?.table
  return !!table && isRightToLeft(table)
}

/**
 * The cells' own edges in client coordinates, as the table's take half a border
 * more. Null until they render; descending in a table from right to left.
 */
export function columnEdges(view: EditorView, table: TableTarget) {
  const { width } = table.map
  const [start, end] = isTableRightToLeft(view, table)
    ? (['right', 'left'] as const)
    : (['left', 'right'] as const)
  const edges = Array.from<number | undefined>({ length: width + 1 })
  for (const { pos, rect } of cellsIn(table)) {
    const { left, right } = rect
    if (edges[right] !== undefined && (left > 0 || edges[0] !== undefined)) {
      continue
    }
    const element = view.nodeDOM(pos) as HTMLElement | null
    if (!element) continue
    const box = element.getBoundingClientRect()
    if (left === 0) edges[0] ??= box[start]
    edges[right] ??= box[end]
  }
  const isPlaced = edges[0] !== undefined && edges[width] !== undefined
  return isPlaced ? filled(edges) : null
}

/** Spreads the missing ones evenly between their neighbours. */
export function filled(edges: readonly (number | undefined)[]) {
  const known = [...edges]
  for (let index = 1; index < known.length; index++) {
    if (known[index] !== undefined) continue
    const next = known.findIndex((edge, at) => at > index && edge !== undefined)
    const before = known[index - 1]!
    known[index] = before + (known[next]! - before) / (next - index + 1)
  }
  return known as number[]
}

/** As laid out, in CSS pixels. */
export function shownColumnWidths(view: EditorView, target: TableTarget) {
  const edges = columnEdges(view, target)
  return (
    edges && edges.slice(1).map((edge, index) => Math.abs(edge - edges[index]!))
  )
}

export function showLastColumn(view: EditorView, target: TableTarget) {
  const wrapper = tableElements(view, target)?.wrapper
  if (!wrapper) return
  const end = isTableRightToLeft(view, target) ? -1 : 1
  wrapper.scrollLeft = end * wrapper.scrollWidth
}

/** Until the table's node renders again; null lays the columns out as stored. */
export function showColumnWidths(
  view: EditorView,
  target: TableTarget,
  widths: readonly number[] | null,
) {
  const table = tableElements(view, target)?.table
  const group = table?.querySelector('colgroup')
  if (!table || !group) return false
  if (!widths) {
    updateColumnsOnResize(target.node, group, table, COLUMN_AUTO_WIDTH)
    return true
  }
  for (const [index, column] of [...group.children].entries()) {
    const { style } = column as HTMLTableColElement
    style.width = `${widths[index]}px`
  }
  table.style.minWidth = ''
  table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`
  return true
}
