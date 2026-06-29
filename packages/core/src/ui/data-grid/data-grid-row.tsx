'use client'

import { type CSSProperties, useMemo } from 'react'

import type { Row } from '@tanstack/react-table'

import { DataGridCell } from './data-grid-cell.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import styles from './styles.module.css'

interface DataGridRowProps<TData> {
  row: Row<TData>
  gridTemplate: string
  rowHeight: number
  offsetY: number
}

export function DataGridRow<TData>({
  row,
  gridTemplate,
  rowHeight,
  offsetY,
}: DataGridRowProps<TData>) {
  const isSelected = isRowEffectivelySelected(row)
  const style = useMemo<CSSProperties>(
    () => ({
      position: 'absolute',
      insetBlockStart: 0,
      insetInlineStart: 0,
      width: '100%',
      height: rowHeight,
      transform: `translateY(${offsetY}px)`,
      gridTemplateColumns: gridTemplate,
    }),
    [gridTemplate, rowHeight, offsetY],
  )
  return (
    <tr
      className={styles['row']}
      style={style}
      aria-selected={row.getCanSelect() ? isSelected : undefined}
      data-selected={isSelected || undefined}
    >
      {row.getVisibleCells().map((cell) => (
        <DataGridCell key={cell.id} cell={cell} />
      ))}
    </tr>
  )
}
