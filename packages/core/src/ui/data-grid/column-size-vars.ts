import type { CSSProperties } from 'react'

import type { ColumnSizingState, RowData, Table } from './table-features.js'

const idents = new Map<string, string>()

/** A column id as part of a custom property name; characters a name cannot hold, e.g. `$`, become their code point. */
function columnIdent(id: string) {
  let ident = idents.get(id)
  if (ident === undefined) {
    ident = id.replaceAll(
      /[^\w-]/gu,
      (char) => `_${char.codePointAt(0)?.toString(16)}`,
    )
    idents.set(id, ident)
  }
  return ident
}

/** The custom property of a column's size, start or end offset. */
export function columnVar(id: string, part: 'size' | 'start' | 'after') {
  return `--col-${columnIdent(id)}-${part}`
}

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
    vars[columnVar(column.id, 'size')] = fluid
      ? `minmax(${column.columnDef.minSize ?? 0}px, 1fr)`
      : `${column.getSize()}px`
    if (fluid) vars['--filler-size'] = '0px'
    const pinned = column.getIsPinned()
    if (pinned === 'start') {
      vars[columnVar(column.id, 'start')] = `${column.getStart('start')}px`
    } else if (pinned === 'end') {
      vars[columnVar(column.id, 'after')] = `${column.getAfter('end')}px`
    }
  }
  return vars as CSSProperties
}
