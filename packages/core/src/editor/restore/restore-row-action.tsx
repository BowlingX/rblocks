import type { IntlShape, MessageDescriptor } from 'react-intl'

import { RotateCcw } from 'lucide-react'

import type { ConfirmCopy } from '#ui/dialog'

import {
  type ColumnDef,
  type RowAction,
  type RowData,
  createActionsColumn,
} from '#ui/data-grid'

import { messages } from './restore-conflict-dialog.lang.js'

const RESTORE_ICON = <RotateCcw />

/** The row action that restores, for grids that offer more than restoring. */
export function restoreRowAction(
  intl: IntlShape,
  onSelect: () => void,
): RowAction {
  return {
    id: 'restore',
    label: intl.formatMessage(messages.restore),
    icon: RESTORE_ICON,
    onSelect,
  }
}

/** The pinned actions column whose only entry restores the rows `canRestore` accepts. */
export function restoreActionsColumn<TData extends RowData, TRow extends TData>(
  intl: IntlShape,
  canRestore: (row: TData) => row is TRow,
  onRestore: (row: TRow) => void,
): ColumnDef<TData, unknown>
export function restoreActionsColumn<TData extends RowData>(
  intl: IntlShape,
  canRestore: (row: TData) => boolean,
  onRestore: (row: TData) => void,
): ColumnDef<TData, unknown>
export function restoreActionsColumn<TData extends RowData>(
  intl: IntlShape,
  canRestore: (row: TData) => boolean,
  onRestore: (row: TData) => void,
) {
  return createActionsColumn<TData>((row) =>
    canRestore(row) ? [restoreRowAction(intl, () => onRestore(row))] : [],
  )
}

/** Confirm copy whose action button reads "Restore". */
export function restoreConfirmCopy(
  title: MessageDescriptor,
  description: MessageDescriptor,
): ConfirmCopy {
  return { title, description, action: messages.restore }
}
