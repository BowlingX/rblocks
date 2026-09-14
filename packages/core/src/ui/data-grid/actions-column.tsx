'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { VisuallyHidden } from '#ui/visually-hidden'

import type { CellContext, ColumnDef, RowData } from './table-features.js'

import { type RowAction, RowActions } from './row-actions.js'
import { messages } from './row-actions.lang.js'

export const ACTIONS_COLUMN_ID = '__actions'
const ACTIONS_COLUMN_WIDTH = 56

// Named for assistive technology only; the column has no visible heading.
function ActionsColumnLabel() {
  const intl = useIntl()
  return <VisuallyHidden>{intl.formatMessage(messages.actions)}</VisuallyHidden>
}

/** A fixed trailing column pinned to the inline end; `cell` renders the row's own action controls. */
export function createCustomActionsColumn<TData extends RowData>(
  cell: (context: CellContext<TData, unknown>) => ReactNode,
): ColumnDef<TData, unknown> {
  return {
    id: ACTIONS_COLUMN_ID,
    header: ActionsColumnLabel,
    size: ACTIONS_COLUMN_WIDTH,
    minSize: ACTIONS_COLUMN_WIDTH,
    maxSize: ACTIONS_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    cell,
  }
}

/** A fixed trailing column whose cells render `RowActions`. */
export function createActionsColumn<TData extends RowData>(
  actions: (row: TData) => readonly RowAction[],
) {
  return createCustomActionsColumn<TData>(({ row }) => (
    <RowActions actions={actions(row.original)} />
  ))
}
