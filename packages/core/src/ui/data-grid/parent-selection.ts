import type { Row, RowSelectionState } from '@tanstack/react-table'

export function syncParentSelection<TData>(
  rows: Array<Row<TData>>,
  selection: RowSelectionState,
) {
  for (const row of rows) {
    const { subRows } = row
    if (!subRows || subRows.length === 0) continue
    syncParentSelection(subRows, selection)
    if (!row.getCanSelect()) continue
    const selectable = subRows.filter((child) => child.getCanSelect())
    const allSelected =
      selectable.length > 0 && selectable.every((child) => selection[child.id])
    if (allSelected) selection[row.id] = true
    else delete selection[row.id]
  }
}

/** A row is shown selected when it is selected itself or all its children are. */
export function isRowEffectivelySelected<TData>(row: Row<TData>): boolean {
  return row.getIsSelected() || row.getIsAllSubRowsSelected()
}
