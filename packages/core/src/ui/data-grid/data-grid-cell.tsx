'use client'

import { flexRender } from '@tanstack/react-table'
import { cx } from 'cva'

import type { Cell, RowData } from './table-features.js'

import { SELECT_COLUMN_ID } from './select-column.js'
import styles from './styles.module.css'

interface DataGridCellProps<TData extends RowData> {
  cell: Cell<TData, unknown>
}

export function DataGridCell<TData extends RowData>({
  cell,
}: DataGridCellProps<TData>) {
  const isSticky = cell.column.id === SELECT_COLUMN_ID
  return (
    <td className={cx(styles['cell'], isSticky && styles['stickyCell'])}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </td>
  )
}
