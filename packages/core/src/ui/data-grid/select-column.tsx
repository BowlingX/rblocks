'use client'

import { useCallback, useId } from 'react'

import type {
  CellContext,
  ColumnDef,
  HeaderContext,
} from '@tanstack/react-table'

import { useIntl } from 'react-intl'

import { Checkbox } from '#ui/form/checkbox'

import { messages } from './data-grid.lang.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import styles from './styles.module.css'

export const SELECT_COLUMN_ID = '__select'

const SELECT_COLUMN_WIDTH = 44

export function SelectHeader<TData>({ table }: HeaderContext<TData, unknown>) {
  const intl = useIntl()
  const id = useId()
  const handleChange = useCallback(
    (checked: boolean) => table.toggleAllRowsSelected(checked),
    [table],
  )
  return (
    <label htmlFor={id} className={styles['selectControl']}>
      <Checkbox
        id={id}
        size="sm"
        aria-label={intl.formatMessage(messages.selectAll)}
        checked={table.getIsAllRowsSelected()}
        indeterminate={
          table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()
        }
        onCheckedChange={handleChange}
      />
    </label>
  )
}

export function SelectCell<TData>({ row }: CellContext<TData, unknown>) {
  const intl = useIntl()
  const id = useId()
  const handleChange = useCallback(
    (checked: boolean) => row.toggleSelected(checked),
    [row],
  )
  return (
    <label htmlFor={id} className={styles['selectControl']}>
      <Checkbox
        id={id}
        size="sm"
        aria-label={intl.formatMessage(messages.selectRow)}
        checked={isRowEffectivelySelected(row)}
        disabled={!row.getCanSelect()}
        indeterminate={row.getIsSomeSelected()}
        onCheckedChange={handleChange}
      />
    </label>
  )
}

export function createSelectColumn<TData>(
  enableSelectAll = true,
): ColumnDef<TData, unknown> {
  return {
    id: SELECT_COLUMN_ID,
    size: SELECT_COLUMN_WIDTH,
    minSize: SELECT_COLUMN_WIDTH,
    maxSize: SELECT_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    header: enableSelectAll ? SelectHeader : undefined,
    cell: SelectCell,
  }
}
