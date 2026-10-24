'use client'

import type { ReactNode } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { DataGridColumn, DataGridRefresh, RowData } from '#ui/data-grid'

import { DataGrid, useDataGridCount } from '#ui/data-grid'
import { EmptyState } from '#ui/empty-state'

interface AdminGridMessages {
  gridLabel: MessageDescriptor
  emptyTitle: MessageDescriptor
  emptyDescription: MessageDescriptor
}

export interface AdminGridProps<TRow extends RowData> {
  rows: readonly TRow[]
  columns: DataGridColumn<TRow>[]
  getRowId: (row: TRow) => string
  fluidColumnId: string
  messages: AdminGridMessages
  /** Footer count, formatted with `count`. */
  count: MessageDescriptor
  loading: boolean
  /** Shown below the empty state, e.g. the create button. */
  emptyAction?: ReactNode
  refresh?: DataGridRefresh
}

/** Loading, empty and refresh state an admin section passes through to its grid. */
export type AdminGridFrameProps = Pick<
  AdminGridProps<RowData>,
  'loading' | 'emptyAction' | 'refresh'
>

/** The filling grid of an admin section with its count footer and empty state. */
export function AdminGrid<TRow extends RowData>({
  rows,
  columns,
  getRowId,
  fluidColumnId,
  messages,
  count,
  loading,
  emptyAction,
  refresh,
}: AdminGridProps<TRow>) {
  const intl = useIntl()
  const footer = useDataGridCount(count)
  return (
    <DataGrid.Root<TRow>
      fill
      count={footer}
      aria-label={intl.formatMessage(messages.gridLabel)}
      columns={columns}
      data={rows as TRow[]}
      getRowId={getRowId}
      fluidColumnId={fluidColumnId}
      isLoading={loading}
      {...refresh}
      emptyState={
        <EmptyState
          title={intl.formatMessage(messages.emptyTitle)}
          description={intl.formatMessage(messages.emptyDescription)}
          action={emptyAction}
        />
      }
    />
  )
}
