import type { IntlShape, MessageDescriptor } from 'react-intl'

import { RotateCcw, Trash2 } from 'lucide-react'

import type { ConfirmCopy } from '#ui/dialog'

import {
  type RowAction,
  type RowData,
  createActionsColumn,
} from '#ui/data-grid'

import { messages } from './restore-conflict-dialog.lang.js'

const RESTORE_ICON = <RotateCcw />
const PURGE_ICON = <Trash2 />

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

/** The row action that deletes a trashed row permanently. */
export function purgeRowAction(
  intl: IntlShape,
  onSelect: () => void,
): RowAction {
  return {
    id: 'purge',
    label: intl.formatMessage(messages.deletePermanently),
    icon: PURGE_ICON,
    tone: 'destructive',
    onSelect,
  }
}

/** The pinned actions column whose only entry restores the rows `canRestore` accepts. */
export function restoreActionsColumn<TData extends RowData, TRow extends TData>(
  intl: IntlShape,
  canRestore: (row: TData) => row is TRow,
  onRestore: (row: TRow) => void,
) {
  return createActionsColumn<TData>((row) =>
    canRestore(row) ? [restoreRowAction(intl, () => onRestore(row))] : [],
  )
}

/** Destructive confirm copy whose action button reads "Delete permanently". */
export function purgeConfirmCopy(
  title: MessageDescriptor,
  description: MessageDescriptor,
): ConfirmCopy {
  return {
    title,
    description,
    action: messages.deletePermanently,
    destructive: true,
  }
}

/** Confirm copy whose action button reads "Restore". */
export function restoreConfirmCopy(
  title: MessageDescriptor,
  description: MessageDescriptor,
): ConfirmCopy {
  return { title, description, action: messages.restore }
}
