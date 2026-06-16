'use client'

import { type Cell, flexRender } from '@tanstack/react-table'
import { cx } from 'cva'

import { SELECT_COLUMN_ID } from './select-column.js'
import styles from './styles.module.css'

interface DataGridCellProps<TData> {
  cell: Cell<TData, unknown>
}

export function DataGridCell<TData>({ cell }: DataGridCellProps<TData>) {
  const isSticky = cell.column.id === SELECT_COLUMN_ID
  return (
    <td className={cx(styles['cell'], isSticky && styles['stickyCell'])}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </td>
  )
}
