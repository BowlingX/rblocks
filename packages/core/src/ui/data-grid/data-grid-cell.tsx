'use client'

import { flexRender } from '@tanstack/react-table'
import { cx } from 'cva'

import type { Cell, RowData } from './table-features.js'

import { pinnedCellStyle } from './pinned-cell.js'
import styles from './styles.module.css'

interface DataGridCellProps<TData extends RowData> {
  cell: Cell<TData, unknown>
}

export function DataGridCell<TData extends RowData>({
  cell,
}: DataGridCellProps<TData>) {
  const { column } = cell
  const pinned = pinnedCellStyle(column)
  return (
    <td
      className={cx(styles['cell'], pinned && styles['pinnedCell'])}
      style={pinned ?? undefined}
      data-column-id={column.id}
    >
      {flexRender(column.columnDef.cell, cell.getContext())}
    </td>
  )
}
