import type { ColumnDef, RowData } from './table-features.js'

import { SelectCell, SelectColumnLabel, SelectHeader } from './select-cells.js'

export const SELECT_COLUMN_ID = '__select'

export const SELECT_COLUMN_WIDTH = 44

export function createSelectColumn<TData extends RowData>(
  enableSelectAll = true,
): ColumnDef<TData, unknown> {
  return {
    id: SELECT_COLUMN_ID,
    size: SELECT_COLUMN_WIDTH,
    minSize: SELECT_COLUMN_WIDTH,
    maxSize: SELECT_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    header: enableSelectAll ? SelectHeader : SelectColumnLabel,
    cell: SelectCell,
  }
}
