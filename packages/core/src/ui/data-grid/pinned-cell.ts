import type { Column, RowData } from './table-features.js'

import { columnVar } from './column-size-vars.js'

/** Sticky offset for a pinned column: the pinned columns before it in its region. */
export function pinnedCellStyle<TData extends RowData>(column: Column<TData>) {
  switch (column.getIsPinned()) {
    case 'start':
      return { insetInlineStart: `var(${columnVar(column.id, 'start')})` }
    case 'end':
      return { insetInlineEnd: `var(${columnVar(column.id, 'after')})` }
    default:
      return null
  }
}
