'use client'

import { flexRender } from '@tanstack/react-table'
import { cx } from 'cva'

import type { Cell, RowData } from './table-features.js'

import { stickyCellClass } from './sticky-columns.js'
import styles from './styles.module.css'

interface DataGridCellProps<TData extends RowData> {
  cell: Cell<TData, unknown>
}

export function DataGridCell<TData extends RowData>({
  cell,
}: DataGridCellProps<TData>) {
  return (
    <td className={cx(styles['cell'], stickyCellClass(cell.column.id))}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </td>
  )
}
