import {
  DATE_COMPACT_FORMAT,
  DATETIME_COMPACT_FORMAT,
} from '#utils/format-datetime.js'

import type { ColumnDef, RowData } from './table-features.js'

import { createDateCell } from './date-cell.js'

const DateCell = createDateCell(DATE_COMPACT_FORMAT)
const DateTimeCell = createDateCell(DATETIME_COMPACT_FORMAT)

interface DateColumnOptions<TData extends RowData> {
  id: string
  header: string
  accessorFn: (row: TData) => string | null | undefined
  /** Sort newest first on the first click. */
  sortDescFirst?: boolean
  /** Render the time inline instead of on hover. */
  withTime?: boolean
  /** Overrides the default width. */
  size?: number
}

/** A sortable date column; 110px wide by default, or 150px with the time inline. */
export function createDateColumn<TData extends RowData>({
  id,
  header,
  accessorFn,
  sortDescFirst,
  withTime = false,
  size = withTime ? 150 : 110,
}: DateColumnOptions<TData>): ColumnDef<TData, unknown> {
  return {
    id,
    accessorFn,
    header,
    sortDescFirst,
    size,
    cell: withTime ? DateTimeCell : DateCell,
  }
}
