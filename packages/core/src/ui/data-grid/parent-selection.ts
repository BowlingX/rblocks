import type { Row, RowData, RowSelectionState } from './table-features.js'

export function syncParentSelection<TData extends RowData>(
  rows: Array<Row<TData>>,
  selection: RowSelectionState,
) {
  for (const row of rows) {
    const { subRows } = row
    if (!subRows || subRows.length === 0) continue
    syncParentSelection(subRows, selection)
    if (!row.getCanSelect() || !row.getCanSelectSubRows()) continue
    const selectable = subRows.filter((child) => child.getCanSelect())
    const allSelected =
      selectable.length > 0 && selectable.every((child) => selection[child.id])
    if (allSelected) selection[row.id] = true
    else delete selection[row.id]
  }
}

/** A row is shown selected when it is selected itself or, while selecting a parent selects its children, all its children are. */
export function isRowEffectivelySelected<TData extends RowData>(
  row: Row<TData>,
) {
  return (
    row.getIsSelected() ||
    (row.getCanSelectSubRows() && row.getIsAllSubRowsSelected())
  )
}
