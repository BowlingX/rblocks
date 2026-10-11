'use client'

import { type CSSProperties, type HTMLAttributes, memo, useMemo } from 'react'

import type { VirtualItem } from '@tanstack/react-virtual'

import type { Row, RowData } from './table-features.js'

import { DataGridRow } from './data-grid-row.js'
import {
  type RowReorder,
  SortableDataGridRow,
  SortableRows,
} from './sortable-rows.js'
import styles from './styles.module.css'

interface DataGridBodyProps<TData extends RowData> {
  rows: Array<Row<TData>>
  virtualItems: Array<VirtualItem>
  totalSize: number
  gridTemplate: string
  rowHeight: number
  isResizing: boolean
  getRowProps?: (row: TData) => HTMLAttributes<HTMLTableRowElement> | undefined
  onRowReorder?: (move: RowReorder<TData>) => void
  rowReorderDisabled?: boolean
}

interface Slot {
  index: number
  start: number
}

/** Keeps the dragged row rendered once it scrolls out of the virtual window, so the drag can continue. */
function withActiveRow(
  slots: readonly Slot[],
  activeIndex: number,
  rowHeight: number,
) {
  if (activeIndex === -1 || slots.some((slot) => slot.index === activeIndex)) {
    return slots
  }
  return [
    ...slots,
    { index: activeIndex, start: activeIndex * rowHeight },
  ].toSorted((a, b) => a.index - b.index)
}

function DataGridBodyImpl<TData extends RowData>({
  rows,
  virtualItems,
  totalSize,
  gridTemplate,
  rowHeight,
  getRowProps,
  onRowReorder,
  rowReorderDisabled,
}: DataGridBodyProps<TData>) {
  const bodyStyle = useMemo<CSSProperties>(
    () => ({ height: totalSize }),
    [totalSize],
  )
  const RowComponent = onRowReorder ? SortableDataGridRow : DataGridRow
  const renderRows = (slots: readonly Slot[]) =>
    slots.map(({ index, start }) => {
      const row = rows[index]
      if (!row) return null
      return (
        <RowComponent
          key={row.id}
          row={row}
          gridTemplate={gridTemplate}
          rowHeight={rowHeight}
          offsetY={start}
          rowProps={getRowProps?.(row.original)}
        />
      )
    })
  return (
    <tbody className={styles['body']} style={bodyStyle}>
      {onRowReorder ? (
        <SortableRows
          rows={rows}
          rowHeight={rowHeight}
          disabled={rowReorderDisabled}
          onReorder={onRowReorder}
        >
          {(activeIndex) =>
            renderRows(withActiveRow(virtualItems, activeIndex, rowHeight))
          }
        </SortableRows>
      ) : (
        renderRows(virtualItems)
      )}
    </tbody>
  )
}

/** Rows follow column tracks through CSS variables, so a drag in progress keeps the last render. */
export const DataGridBody = memo(
  DataGridBodyImpl,
  (_previous, next) => next.isResizing,
) as typeof DataGridBodyImpl
