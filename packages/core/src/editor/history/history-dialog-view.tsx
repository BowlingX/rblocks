'use client'

import { type ReactNode, useMemo } from 'react'

import { FileDiff } from 'lucide-react'
import { useIntl } from 'react-intl'

import type {
  HistoryEntryRow,
  HistoryGridRow,
  HistoryGroupRow,
} from '#cms/restore'
import type { DataGridRefresh } from '#ui/data-grid'

import { restoreRowAction } from '#editor/restore'
import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  ExpandToggle,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
  useDataGridCount,
} from '#ui/data-grid'
import { Dialog } from '#ui/dialog'
import { inlineRow } from '#ui/shared/inline-row.js'
import { truncate } from '#ui/shared/truncate.js'
import {
  DATETIME_COMPACT_FORMAT,
  DATETIME_DISPLAY_FORMAT,
} from '#utils/format-datetime.js'

import { messages } from './history-dialog.lang.js'
import styles from './history-dialog.module.css'

const getRowId = (row: HistoryGridRow) =>
  row.kind === 'group' ? row.id : `entry:${row.rowId}`

const getSubRows = (row: HistoryGridRow) =>
  row.kind === 'group' ? row.subRows : undefined

function WhenCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  if (data.kind === 'group') {
    return (
      <span className={inlineRow()}>
        <ExpandToggle row={row} />
        <span className={styles['groupName']}>{data.variantName}</span>
      </span>
    )
  }
  return (
    <span className={inlineRow()}>
      <ExpandToggle row={row} />
      <span
        className={truncate()}
        title={intl.formatDate(data.createdAt, DATETIME_DISPLAY_FORMAT)}
      >
        {intl.formatDate(data.createdAt, DATETIME_COMPACT_FORMAT)}
      </span>
    </span>
  )
}

function CurrentBadgeCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  if (data.kind !== 'entry' || !data.isCurrent) return null
  return (
    <Badge variant="success">{intl.formatMessage(messages.badgeCurrent)}</Badge>
  )
}

function ActionCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  if (data.kind === 'group') return null
  return (
    <span>
      {data.action === 'publish'
        ? intl.formatMessage(messages.actionPublish)
        : intl.formatMessage(messages.actionUnpublish)}
    </span>
  )
}

const isPublished = (row: HistoryGridRow): row is HistoryEntryRow =>
  row.kind === 'entry' && row.action === 'publish'

const COMPARE_ICON = <FileDiff />

export interface HistoryDialogViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: HistoryGroupRow[]
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  /** Versions on the server and loaded so far, counted in the footer. */
  totalCount: number
  loadedCount: number
  onRestore: (row: HistoryEntryRow) => void
  onCompare: (row: HistoryEntryRow) => void
  children?: ReactNode
  /** Spins the refresh button while rows reload in the background, and refreshes them on click. */
  refresh?: DataGridRefresh
}

export function HistoryDialogView({
  open,
  onOpenChange,
  groups,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  totalCount,
  loadedCount,
  onRestore,
  onCompare,
  children,
  refresh,
}: HistoryDialogViewProps) {
  const intl = useIntl()

  const columns = useMemo(
    () =>
      createDataGridColumns<HistoryGridRow>([
        {
          id: 'when',
          header: intl.formatMessage(messages.colWhen),
          minSize: 160,
          cell: WhenCell,
        },
        {
          id: 'status',
          header: intl.formatMessage(messages.colStatus),
          size: 104,
          cell: CurrentBadgeCell,
        },
        createUserColumn<HistoryGridRow>({
          id: 'createdBy',
          header: intl.formatMessage(messages.colCreatedBy),
          size: 150,
          user: (row) => (row.kind === 'entry' ? row.createdByUser : undefined),
        }),
        createUserColumn<HistoryGridRow>({
          id: 'by',
          header: intl.formatMessage(messages.colBy),
          size: 150,
          user: (row) =>
            row.kind === 'entry' ? row.publishedByUser : undefined,
          fallbackLabel: (row) =>
            row.kind === 'entry' ? row.publishedBy : undefined,
        }),
        {
          id: 'action',
          header: intl.formatMessage(messages.colAction),
          size: 120,
          cell: ActionCell,
        },
        createActionsColumn<HistoryGridRow>((row) =>
          isPublished(row)
            ? [
                {
                  id: 'compare',
                  label: intl.formatMessage(messages.compare),
                  icon: COMPARE_ICON,
                  onSelect: () => onCompare(row),
                },
                restoreRowAction(intl, () => onRestore(row)),
              ]
            : [],
        ),
      ]),
    [intl, onRestore, onCompare],
  )

  const count = useDataGridCount(messages.versionCount, totalCount, loadedCount)

  return (
    <Dialog.GridWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
    >
      <DataGrid.Root<HistoryGridRow>
        aria-label={intl.formatMessage(messages.gridLabel)}
        fill
        count={count}
        columns={columns}
        data={groups}
        getRowId={getRowId}
        getSubRows={getSubRows}
        fluidColumnId="when"
        defaultExpanded={true}
        enableSorting={false}
        isLoading={loading}
        {...refresh}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isLoadingMore={loadingMore}
        emptyState={intl.formatMessage(messages.empty)}
        estimateRowSize={44}
      />
      {children}
    </Dialog.GridWindow>
  )
}
