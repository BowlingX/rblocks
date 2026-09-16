'use client'

import type { CellContext, RowData } from './table-features.js'

/** Wraps a plain value so the cell can truncate it. */
export function DefaultCell<TData extends RowData>({
  renderValue,
}: CellContext<TData, unknown>) {
  const value = renderValue()
  return <span>{value == null ? null : String(value)}</span>
}
