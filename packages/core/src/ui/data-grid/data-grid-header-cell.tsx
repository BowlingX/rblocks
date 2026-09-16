'use client'

import { flexRender } from '@tanstack/react-table'
import { cx } from 'cva'
import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react'

import type { Header, RowData } from './table-features.js'

import { pinnedCellStyle } from './pinned-cell.js'
import { ResizeHandle } from './resize-handle.js'
import styles from './styles.module.css'

type SortDirection = false | 'asc' | 'desc'

const ARIA_SORT = {
  asc: 'ascending',
  desc: 'descending',
  false: 'none',
} as const

interface DataGridHeaderCellProps<TData extends RowData> {
  header: Header<TData, unknown>
  enableColumnResizing: boolean
}

function SortIcon({ direction }: { direction: SortDirection }) {
  if (direction === 'asc') return <ChevronUp className={styles['sortIcon']} />
  if (direction === 'desc')
    return <ChevronDown className={styles['sortIcon']} />
  return (
    <ChevronsUpDown
      className={cx(styles['sortIcon'], styles['sortIconIdle'])}
    />
  )
}

export function DataGridHeaderCell<TData extends RowData>({
  header,
  enableColumnResizing,
}: DataGridHeaderCellProps<TData>) {
  const { column } = header
  const canSort = column.getCanSort()
  const sortDirection = column.getIsSorted()
  const pinned = pinnedCellStyle(column)

  const content = header.isPlaceholder
    ? null
    : flexRender(column.columnDef.header, header.getContext())

  return (
    <th
      scope="col"
      className={cx(styles['headerCell'], pinned && styles['pinnedCell'])}
      style={pinned ?? undefined}
      data-column-id={column.id}
      aria-sort={canSort ? ARIA_SORT[`${sortDirection}`] : undefined}
    >
      {canSort ? (
        <button
          type="button"
          className={styles['sortButton']}
          onClick={column.getToggleSortingHandler()}
        >
          <span className={styles['headerLabel']}>{content}</span>
          <SortIcon direction={sortDirection} />
        </button>
      ) : (
        <span className={styles['headerLabel']}>{content}</span>
      )}
      {enableColumnResizing && column.getCanResize() && (
        <ResizeHandle header={header} />
      )}
    </th>
  )
}
