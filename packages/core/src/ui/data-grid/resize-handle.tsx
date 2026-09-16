'use client'

import { type KeyboardEvent, type MouseEvent, useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { Header, RowData } from './table-features.js'

import { measureColumnContentWidth } from './auto-fit-column.js'
import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

const RESIZE_STEP = 8

interface ResizeHandleProps<TData extends RowData> {
  header: Header<TData, unknown>
}

/** Drag to resize, arrow keys to step, double-click to fit the column to its content. */
export function ResizeHandle<TData extends RowData>({
  header,
}: ResizeHandleProps<TData>) {
  const intl = useIntl()
  const { column } = header

  const setColumnSize = useCallback(
    (size: number) =>
      column.table.setColumnSizing((old) => ({ ...old, [column.id]: size })),
    [column],
  )

  const handleFitToContent = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const tableElement = event.currentTarget.closest('table')
      if (tableElement) {
        setColumnSize(measureColumnContentWidth(tableElement, column))
      }
    },
    [column, setColumnSize],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const delta = event.key === 'ArrowLeft' ? -RESIZE_STEP : RESIZE_STEP
      setColumnSize(column.getSize() + delta)
    },
    [column, setColumnSize],
  )

  return (
    <button
      type="button"
      className={styles['resizeHandle']}
      aria-label={intl.formatMessage(messages.resizeColumn)}
      data-resizing={column.getIsResizing() || undefined}
      onMouseDown={header.getResizeHandler()}
      onTouchStart={header.getResizeHandler()}
      onDoubleClick={handleFitToContent}
      onKeyDown={handleKeyDown}
    />
  )
}
