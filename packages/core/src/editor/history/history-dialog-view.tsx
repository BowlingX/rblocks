'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
} from 'react'

import { useIntl } from 'react-intl'

import type {
  HistoryEntryRow,
  HistoryGridRow,
  HistoryGroupRow,
} from '#cms/restore'

import { RestoreActionButton, RestoreGridDialog } from '#editor/restore'
import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  ExpandToggle,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'

import { messages } from './history-dialog.lang.js'
import styles from './history-dialog.module.css'

interface HistoryRowContextValue {
  restoringId: string | null
  onRestore: (row: HistoryEntryRow) => void
}

const HistoryRowContext = createContext<HistoryRowContextValue | null>(null)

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
      <span>
        {intl.formatDate(data.createdAt, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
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

function RestoreEntryAction({ entry }: { entry: HistoryEntryRow }) {
  const ctx = useContext(HistoryRowContext)
  const restorable = entry.action === 'publish'
  const handleClick = useCallback(() => {
    if (restorable) ctx?.onRestore(entry)
  }, [ctx, entry, restorable])
  return (
    <RestoreActionButton
      busy={ctx?.restoringId === entry.rowId}
      disabled={!restorable}
      onClick={handleClick}
    />
  )
}

function RestoreActionCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const data = row.original
  return data.kind === 'entry' ? <RestoreEntryAction entry={data} /> : null
}

export interface HistoryDialogViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: HistoryGroupRow[]
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  restoringId: string | null
  onRestore: (row: HistoryEntryRow) => void
  children?: ReactNode
}

export function HistoryDialogView({
  open,
  onOpenChange,
  groups,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  restoringId,
  onRestore,
  children,
}: HistoryDialogViewProps) {
  const intl = useIntl()

  const ctxValue = useMemo<HistoryRowContextValue>(
    () => ({ restoringId, onRestore }),
    [restoringId, onRestore],
  )

  const columns = useMemo(
    () =>
      createDataGridColumns<HistoryGridRow>([
        {
          id: 'when',
          header: intl.formatMessage(messages.colWhen),
          size: 200,
          cell: WhenCell,
        },
        {
          id: 'status',
          header: intl.formatMessage(messages.colStatus),
          size: 104,
          cell: CurrentBadgeCell,
        },
        createUserColumn<HistoryGridRow>({
          id: 'by',
          header: intl.formatMessage(messages.colBy),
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
        {
          id: 'actions',
          header: '',
          size: 120,
          cell: RestoreActionCell,
        },
      ]),
    [intl],
  )

  return (
    <RestoreGridDialog
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      windowClassName={styles['window']}
    >
      <HistoryRowContext.Provider value={ctxValue}>
        <DataGrid.Root<HistoryGridRow>
          aria-label={intl.formatMessage(messages.gridLabel)}
          className={styles['grid']}
          columns={columns}
          data={groups}
          getRowId={getRowId}
          getSubRows={getSubRows}
          defaultExpanded={true}
          enableSorting={false}
          isLoading={loading}
          onLoadMore={onLoadMore}
          hasNextPage={hasNextPage}
          isLoadingMore={loadingMore}
          emptyState={intl.formatMessage(messages.empty)}
          estimateRowSize={44}
        />
      </HistoryRowContext.Provider>
      {children}
    </RestoreGridDialog>
  )
}
