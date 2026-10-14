'use client'

import { useCallback, useId } from 'react'

import { useIntl } from 'react-intl'

import { Checkbox } from '#ui/form/checkbox'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { CellContext, HeaderContext, RowData } from './table-features.js'

import { messages } from './data-grid.lang.js'
import { isRowEffectivelySelected } from './parent-selection.js'
import styles from './styles.module.css'

export function SelectHeader<TData extends RowData>({
  table,
}: HeaderContext<TData, unknown>) {
  const intl = useIntl()
  const id = useId()
  const handleChange = useCallback(
    (checked: boolean) => table.toggleAllRowsSelected(checked),
    [table],
  )
  const selectable = table
    .getCoreRowModel()
    .flatRows.filter((row) => row.getCanSelect())
  const all =
    selectable.length > 0 && selectable.every((row) => row.getIsSelected())
  return (
    <label htmlFor={id} className={styles['selectControl']}>
      <Checkbox
        id={id}
        size="sm"
        aria-label={intl.formatMessage(messages.selectAll)}
        checked={all}
        indeterminate={!all && table.getSelectedRowModel().flatRows.length > 0}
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
        indeterminate={row.getCanSelectSubRows() && row.getIsSomeSelected()}
        onCheckedChange={handleChange}
      />
    </label>
  )
}

// A header cell with no accessible text fails axe's `empty-table-header`, so
// the checkbox-less variant still names the column for assistive technology.
export function SelectColumnLabel() {
  const intl = useIntl()
  return (
    <VisuallyHidden>{intl.formatMessage(messages.selectColumn)}</VisuallyHidden>
  )
}
