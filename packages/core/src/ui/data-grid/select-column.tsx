'use client'

import { useCallback, useId } from 'react'

import { useIntl } from 'react-intl'

import { Checkbox } from '#ui/form/checkbox'
import { VisuallyHidden } from '#ui/visually-hidden'

import type {
  CellContext,
  ColumnDef,
  HeaderContext,
  RowData,
} from './table-features.js'

import { messages } from './data-grid.lang.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import styles from './styles.module.css'

export const SELECT_COLUMN_ID = '__select'

const SELECT_COLUMN_WIDTH = 44

export function SelectHeader<TData extends RowData>({
  table,
}: HeaderContext<TData, unknown>) {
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

export function SelectCell<TData extends RowData>({
  row,
}: CellContext<TData, unknown>) {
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

// A header cell with no accessible text fails axe's `empty-table-header`, so
// the checkbox-less variant still names the column for assistive technology.
function SelectColumnLabel() {
  const intl = useIntl()
  return (
    <VisuallyHidden>{intl.formatMessage(messages.selectColumn)}</VisuallyHidden>
  )
}

export function createSelectColumn<TData extends RowData>(
  enableSelectAll = true,
): ColumnDef<TData, unknown> {
  return {
    id: SELECT_COLUMN_ID,
    size: SELECT_COLUMN_WIDTH,
    minSize: SELECT_COLUMN_WIDTH,
    maxSize: SELECT_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    header: enableSelectAll ? SelectHeader : SelectColumnLabel,
    cell: SelectCell,
  }
}
