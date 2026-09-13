import type { ColumnDef, RowData } from './table-features.js'

export type DataGridColumn<TData extends RowData, TValue = unknown> = ColumnDef<
  TData,
  TValue
>

/**
 * Identity helper that locks `TData` so every column's `cell`/`header` callback
 * is inferred without per-column generic annotations.
 */
export function createDataGridColumns<TData extends RowData>(
  columns: Array<DataGridColumn<TData>>,
) {
  return columns
}
