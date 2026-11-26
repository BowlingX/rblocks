'use client'

import type { ReactNode } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import {
  type DataGridProps,
  type DataGridRefresh,
  type RowData,
  DataGrid,
  useDataGridCount,
} from '#ui/data-grid'
import { Dialog } from '#ui/dialog'

export interface RestoreGridDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  /** Items on the server, counted in the footer. */
  totalCount: number
  children?: ReactNode
  refresh?: DataGridRefresh
}

/** A dialog window around an expanded tree grid of restorable rows; `messages` supplies the title, grid label and empty state. */
export function RestoreGridDialog<Row extends RowData>({
  open,
  onOpenChange,
  onOpenChangeComplete,
  loading,
  loadingMore,
  totalCount,
  loadedCount,
  refresh,
  messages,
  countMessage,
  children,
  actions,
  ...grid
}: RestoreGridDialogProps &
  DataGridProps<Row> & {
    messages: Record<'title' | 'gridLabel' | 'empty', MessageDescriptor>
    countMessage: MessageDescriptor
    loadedCount: number
    /** Rendered at the start of the dialog footer. */
    actions?: ReactNode
  }) {
  const intl = useIntl()
  const count = useDataGridCount(countMessage, totalCount, loadedCount)

  return (
    <Dialog.GridWindow
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      title={intl.formatMessage(messages.title)}
      actions={actions}
    >
      <DataGrid.Root<Row>
        aria-label={intl.formatMessage(messages.gridLabel)}
        fill
        count={count}
        defaultExpanded={true}
        isLoading={loading}
        {...refresh}
        isLoadingMore={loadingMore}
        emptyState={intl.formatMessage(messages.empty)}
        estimateRowSize={44}
        {...grid}
      />
      {children}
    </Dialog.GridWindow>
  )
}
