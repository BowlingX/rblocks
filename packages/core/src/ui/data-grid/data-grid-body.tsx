'use client'

import { type CSSProperties, type HTMLAttributes, memo, useMemo } from 'react'

import type { VirtualItem } from '@tanstack/react-virtual'

import { parseOncePerObject } from '#utils/parse-once.js'

import type { Row, RowData } from './table-features.js'

import { DataGridRow } from './data-grid-row.js'
import { RowRevisionContext } from './row-revision-context.js'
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
  rowRevision: unknown
  getRowProps?: (row: TData) => HTMLAttributes<HTMLTableRowElement> | undefined
  onRowReorder?: (move: RowReorder<TData>) => void
  rowReorderDisabled?: boolean
}

interface Slot {
  index: number
  start: number
}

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

function useCachedRowProps<TData extends RowData>(
  getRowProps: DataGridBodyProps<TData>['getRowProps'],
) {
  return useMemo(
    () =>
      getRowProps &&
      parseOncePerObject(
        (row) => getRowProps((row as Row<TData>).original) ?? null,
      ),
    [getRowProps],
  )
}

function DataGridBodyImpl<TData extends RowData>({
  rows,
  virtualItems,
  totalSize,
  gridTemplate,
  rowHeight,
  rowRevision,
  getRowProps,
  onRowReorder,
  rowReorderDisabled,
}: DataGridBodyProps<TData>) {
  const bodyStyle = useMemo<CSSProperties>(
    () => ({ height: totalSize }),
    [totalSize],
  )
  const rowPropsOf = useCachedRowProps(getRowProps)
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
          rowProps={rowPropsOf?.(row) ?? undefined}
        />
      )
    })
  return (
    <tbody className={styles['body']} style={bodyStyle}>
      <RowRevisionContext value={rowRevision}>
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
      </RowRevisionContext>
    </tbody>
  )
}

/** Rows follow column tracks through CSS variables, so a drag in progress keeps the last render. */
export const DataGridBody = memo(
  DataGridBodyImpl,
  (_previous, next) => next.isResizing,
) as typeof DataGridBodyImpl
