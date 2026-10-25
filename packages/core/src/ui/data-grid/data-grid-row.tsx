'use client'

import {
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent,
  type Ref,
  memo,
  use,
  useCallback,
  useMemo,
} from 'react'

import { cx } from 'cva'

import type { Row, RowData } from './table-features.js'

import { DataGridCell } from './data-grid-cell.js'
import { EdgeFade } from './edge-fade.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import { RowRevisionContext } from './row-revision-context.js'
import styles from './styles.module.css'

export interface DataGridRowProps<TData extends RowData> {
  row: Row<TData>
  gridTemplate: string
  rowHeight: number
  offsetY: number
  rowProps?: HTMLAttributes<HTMLTableRowElement>
  dragY?: number
  transition?: string
  dragging?: boolean
  ref?: Ref<HTMLTableRowElement>
}

const CONTROLS =
  'a, button, input, label, select, textarea, [role="checkbox"], [role="menuitem"]'

function activatesRow(event: MouseEvent<HTMLTableRowElement>) {
  const row = event.currentTarget
  const target = event.target as Element
  const control = target.closest(CONTROLS)
  return row.contains(target) && !(control && row.contains(control))
}

function DataGridRowImpl<TData extends RowData>({
  row,
  gridTemplate,
  rowHeight,
  offsetY,
  rowProps,
  dragY,
  transition,
  dragging,
  ref,
}: DataGridRowProps<TData>) {
  use(RowRevisionContext)
  const isSelected = isRowEffectivelySelected(row)
  const onRowClick = rowProps?.onClick
  const handleClick = useCallback(
    (event: MouseEvent<HTMLTableRowElement>) => {
      if (activatesRow(event)) onRowClick?.(event)
    },
    [onRowClick],
  )
  const style = useMemo<CSSProperties>(
    () => ({
      ...rowProps?.style,
      position: 'absolute',
      insetBlockStart: dragY === undefined ? 0 : offsetY,
      insetInlineStart: 0,
      width: '100%',
      height: rowHeight,
      transform:
        dragY === undefined
          ? `translateY(${offsetY}px)`
          : `translate3d(0, ${dragY}px, 0)`,
      transition,
      gridTemplateColumns: gridTemplate,
    }),
    [gridTemplate, rowHeight, offsetY, dragY, transition, rowProps?.style],
  )
  return (
    <tr
      {...rowProps}
      onClick={onRowClick ? handleClick : undefined}
      data-activatable={onRowClick ? true : undefined}
      ref={ref}
      className={cx(styles['row'], rowProps?.className)}
      data-dragging={dragging || undefined}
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

export const DataGridRow = memo(DataGridRowImpl) as typeof DataGridRowImpl
