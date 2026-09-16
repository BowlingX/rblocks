import type { Column, RowData } from './table-features.js'

/** Sticky offset for a pinned column: the pinned columns before it in its region. */
export function pinnedCellStyle<TData extends RowData>(column: Column<TData>) {
  switch (column.getIsPinned()) {
    case 'start':
      return { insetInlineStart: `var(--col-${column.id}-start)` }
    case 'end':
      return { insetInlineEnd: `var(--col-${column.id}-after)` }
    default:
      return null
  }
}
