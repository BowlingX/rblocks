'use client'

import { type KeyboardEvent, useCallback } from 'react'

import { flexRender } from '@tanstack/react-table'
import { cx } from 'cva'
import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { Header, RowData } from './table-features.js'

import { messages } from './data-grid.lang.js'
import { SELECT_COLUMN_ID } from './select-column.js'
import styles from './styles.module.css'

const RESIZE_STEP = 8
const MIN_COLUMN_SIZE = 20

interface DataGridHeaderCellProps<TData extends RowData> {
  header: Header<TData, unknown>
  enableColumnResizing: boolean
}

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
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
  const intl = useIntl()
  const { column } = header
  const isSticky = column.id === SELECT_COLUMN_ID
  const canSort = column.getCanSort()
  const sortDirection = column.getIsSorted()
  const canResize = enableColumnResizing && column.getCanResize()

  const handleResetSize = useCallback(() => column.resetSize(), [column])

  const handleResizeKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const delta = event.key === 'ArrowLeft' ? -RESIZE_STEP : RESIZE_STEP
      const min = column.columnDef.minSize ?? MIN_COLUMN_SIZE
      const nextSize = Math.max(min, column.getSize() + delta)
      header.getContext().table.setColumnSizing((old) => ({
        ...old,
        [column.id]: nextSize,
      }))
    },
    [column, header],
  )

  const ariaSort = canSort
    ? sortDirection === 'asc'
      ? 'ascending'
      : sortDirection === 'desc'
        ? 'descending'
        : 'none'
    : undefined

  const content = header.isPlaceholder
    ? null
    : flexRender(column.columnDef.header, header.getContext())

  return (
    <th
      scope="col"
      className={cx(styles['headerCell'], isSticky && styles['stickyCell'])}
      aria-sort={ariaSort}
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
      {canResize && (
        <button
          type="button"
          className={styles['resizeHandle']}
          aria-label={intl.formatMessage(messages.resizeColumn)}
          data-resizing={column.getIsResizing() || undefined}
          onMouseDown={header.getResizeHandler()}
          onTouchStart={header.getResizeHandler()}
          onDoubleClick={handleResetSize}
          onKeyDown={handleResizeKeyDown}
        />
      )}
    </th>
  )
}
