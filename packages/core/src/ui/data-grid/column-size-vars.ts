import type { CSSProperties } from 'react'

import type { Table } from '@tanstack/react-table'

export function getColumnSizeVars<TData>(table: Table<TData>): CSSProperties {
  const vars: Record<string, string> = {}
  for (const header of table.getFlatHeaders()) {
    vars[`--header-${header.id}-size`] = `${header.getSize()}px`
    vars[`--col-${header.column.id}-size`] = `${header.column.getSize()}px`
  }
  return vars as CSSProperties
}
