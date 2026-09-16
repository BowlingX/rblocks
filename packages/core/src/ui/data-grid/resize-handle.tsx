'use client'

import {
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  type TouchEvent,
  useCallback,
} from 'react'

import { flushSync } from 'react-dom'
import { useIntl } from 'react-intl'

import type { Header, RowData } from './table-features.js'

import { measureColumnContentWidth } from './auto-fit-column.js'
import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

const RESIZE_STEP = 8

interface ResizeHandleProps<TData extends RowData> {
  header: Header<TData, unknown>
}

function renderedWidth(event: SyntheticEvent<HTMLButtonElement>) {
  const cell = event.currentTarget.closest('th')
  return cell ? Math.round(cell.getBoundingClientRect().width) : null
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

  // A fluid column renders wider than its declared size; the drag must start from what is on screen.
  const handleDragStart = useCallback(
    (event: MouseEvent<HTMLButtonElement> | TouchEvent<HTMLButtonElement>) => {
      const width = renderedWidth(event)
      if (width !== null && width !== column.getSize()) {
        flushSync(() => setColumnSize(width))
      }
      header.getResizeHandler()(event)
    },
    [column, header, setColumnSize],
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
      setColumnSize((renderedWidth(event) ?? column.getSize()) + delta)
    },
    [column, setColumnSize],
  )

  return (
    <button
      type="button"
      className={styles['resizeHandle']}
      aria-label={intl.formatMessage(messages.resizeColumn)}
      data-resizing={column.getIsResizing() || undefined}
      onMouseDown={handleDragStart}
      onTouchStart={handleDragStart}
      onDoubleClick={handleFitToContent}
      onKeyDown={handleKeyDown}
    />
  )
}
