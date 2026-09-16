import type { CSSProperties } from 'react'

import type { ColumnSizingState, RowData, Table } from './table-features.js'

/** Column tracks, the trailing filler and pinned offsets, published once so rows follow them through CSS alone. */
export function getColumnSizeVars<TData extends RowData>(
  table: Table<TData>,
  columnSizing: ColumnSizingState,
  fluidColumnId: string | undefined,
) {
  const vars: Record<string, string> = {
    '--pinned-start-size': `${table.getStartTotalSize()}px`,
    '--pinned-end-size': `${table.getEndTotalSize()}px`,
    '--filler-size': 'minmax(0, 1fr)',
  }
  for (const { column } of table.getLeafHeaders()) {
    const fluid =
      column.id === fluidColumnId && columnSizing[column.id] === undefined
    vars[`--col-${column.id}-size`] = fluid
      ? `minmax(${column.columnDef.minSize ?? 0}px, 1fr)`
      : `${column.getSize()}px`
    if (fluid) vars['--filler-size'] = '0px'
    const pinned = column.getIsPinned()
    if (pinned === 'start') {
      vars[`--col-${column.id}-start`] = `${column.getStart('start')}px`
    } else if (pinned === 'end') {
      vars[`--col-${column.id}-after`] = `${column.getAfter('end')}px`
    }
  }
  return vars as CSSProperties
}
