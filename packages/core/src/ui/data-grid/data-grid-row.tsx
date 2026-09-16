'use client'

import { type CSSProperties, type HTMLAttributes, useMemo } from 'react'

import { cx } from 'cva'

import type { Row, RowData } from './table-features.js'

import { DataGridCell } from './data-grid-cell.js'
import { EdgeFade } from './edge-fade.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import styles from './styles.module.css'

interface DataGridRowProps<TData extends RowData> {
  row: Row<TData>
  gridTemplate: string
  rowHeight: number
  offsetY: number
  rowProps?: HTMLAttributes<HTMLTableRowElement>
}

export function DataGridRow<TData extends RowData>({
  row,
  gridTemplate,
  rowHeight,
  offsetY,
  rowProps,
}: DataGridRowProps<TData>) {
  const isSelected = isRowEffectivelySelected(row)
  const style = useMemo<CSSProperties>(
    () => ({
      ...rowProps?.style,
      position: 'absolute',
      insetBlockStart: 0,
      insetInlineStart: 0,
      width: '100%',
      height: rowHeight,
      transform: `translateY(${offsetY}px)`,
      gridTemplateColumns: gridTemplate,
    }),
    [gridTemplate, rowHeight, offsetY, rowProps?.style],
  )
  return (
    <tr
      {...rowProps}
      className={cx(styles['row'], rowProps?.className)}
      style={style}
      aria-selected={row.getCanSelect() ? isSelected : undefined}
      data-selected={isSelected || undefined}
    >
      <EdgeFade edge="start" />
      {row.getVisibleCells().map((cell) => (
        <DataGridCell key={cell.id} cell={cell} />
      ))}
      <EdgeFade edge="end" />
    </tr>
  )
}
