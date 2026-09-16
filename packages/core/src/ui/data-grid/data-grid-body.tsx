'use client'

import { type CSSProperties, type HTMLAttributes, memo, useMemo } from 'react'

import type { VirtualItem } from '@tanstack/react-virtual'

import type { Row, RowData } from './table-features.js'

import { DataGridRow } from './data-grid-row.js'
import styles from './styles.module.css'

interface DataGridBodyProps<TData extends RowData> {
  rows: Array<Row<TData>>
  virtualItems: Array<VirtualItem>
  totalSize: number
  gridTemplate: string
  rowHeight: number
  isResizing: boolean
  getRowProps?: (row: TData) => HTMLAttributes<HTMLTableRowElement> | undefined
}

function DataGridBodyImpl<TData extends RowData>({
  rows,
  virtualItems,
  totalSize,
  gridTemplate,
  rowHeight,
  getRowProps,
}: DataGridBodyProps<TData>) {
  const bodyStyle = useMemo<CSSProperties>(
    () => ({ height: totalSize }),
    [totalSize],
  )
  return (
    <tbody className={styles['body']} style={bodyStyle}>
      {virtualItems.map((virtualItem) => {
        const row = rows[virtualItem.index]
        if (!row) return null
        return (
          <DataGridRow
            key={row.id}
            row={row}
            gridTemplate={gridTemplate}
            rowHeight={rowHeight}
            offsetY={virtualItem.start}
            rowProps={getRowProps?.(row.original)}
          />
        )
      })}
    </tbody>
  )
}

/** Rows follow column tracks through CSS variables, so a drag in progress keeps the last render. */
export const DataGridBody = memo(
  DataGridBodyImpl,
  (_previous, next) => next.isResizing,
) as typeof DataGridBodyImpl
