'use client'

import { type ReactNode, useMemo } from 'react'

import { Folder } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { OrphanedDocumentRow } from '#cms/restore'
import type { DataGridRefresh } from '#ui/data-grid'

import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  ExpandToggle,
  createDataGridColumns,
  createUserColumn,
  useDataGridCount,
} from '#ui/data-grid'
import { Dialog } from '#ui/dialog'
import { truncate } from '#ui/shared/truncate.js'
import {
  DATETIME_COMPACT_FORMAT,
  DATETIME_DISPLAY_FORMAT,
} from '#utils/format-datetime.js'

import { type OrphanedTreeRow, buildOrphanTree } from './build-orphan-tree.js'
import { messages } from './restore-deleted-dialog.lang.js'
import styles from './restore-deleted-dialog.module.css'
import { isFolder, orphanLabel } from './restore-deleted-format.js'
import { restoreActionsColumn } from './restore-row-action.js'

const getRowId = (row: OrphanedTreeRow) => row.nodeId ?? row.documentId ?? ''
const getSubRows = (row: OrphanedTreeRow) => row.subRows
const canRestore = (row: OrphanedTreeRow) => Boolean(row.nodeId && row.tree)

const KIND_MESSAGES = {
  document: messages.kindDocument,
  symbol: messages.kindSymbol,
  template: messages.kindTemplate,
  asset: messages.kindAsset,
}

function kindMessage(row: OrphanedDocumentRow) {
  if (isFolder(row)) return messages.kindFolder
  return KIND_MESSAGES[row.tree ?? 'document']
}

function NameCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return (
    <div className={styles['nameCell']}>
      <ExpandToggle row={row} />
      {isFolder(row.original) && <Folder size={16} aria-hidden />}
      <span className={truncate()}>
        {orphanLabel(row.original, intl.formatMessage(messages.untitled))}
      </span>
    </div>
  )
}

function PathCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const path = row.original.lastKnownSlugPath
  if (!path) return null
  return <Badge title={path}>{path}</Badge>
}

function KindCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return <span>{intl.formatMessage(kindMessage(row.original))}</span>
}

function PublishedCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return (
    <span>
      {row.original.wasPublished
        ? intl.formatMessage(messages.publishedYes)
        : intl.formatMessage(messages.publishedNo)}
    </span>
  )
}

function DeletedCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  const { deletedAt } = row.original
  if (!deletedAt) return <span />
  return (
    <span title={intl.formatDate(deletedAt, DATETIME_DISPLAY_FORMAT)}>
      {intl.formatDate(deletedAt, DATETIME_COMPACT_FORMAT)}
    </span>
  )
}

export interface RestoreDeletedDialogViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rows: OrphanedDocumentRow[]
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  /** Deleted items on the server, counted in the footer. */
  totalCount: number
  onRestore: (row: OrphanedDocumentRow) => void
  children?: ReactNode
  /** Spins the refresh button while rows reload in the background, and refreshes them on click. */
  refresh?: DataGridRefresh
}

export function RestoreDeletedDialogView({
  open,
  onOpenChange,
  rows,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  totalCount,
  onRestore,
  children,
  refresh,
}: RestoreDeletedDialogViewProps) {
  const intl = useIntl()

  const treeRows = useMemo(() => buildOrphanTree(rows), [rows])

  const columns = useMemo(
    () =>
      createDataGridColumns<OrphanedTreeRow>([
        {
          id: 'name',
          header: intl.formatMessage(messages.colName),
          minSize: 160,
          cell: NameCell,
        },
        {
          id: 'path',
          header: intl.formatMessage(messages.colPath),
          size: 160,
          enableSorting: false,
          cell: PathCell,
        },
        {
          id: 'kind',
          header: intl.formatMessage(messages.colKind),
          size: 90,
          cell: KindCell,
        },
        {
          id: 'published',
          header: intl.formatMessage(messages.colPublished),
          size: 100,
          cell: PublishedCell,
        },
        {
          id: 'deleted',
          header: intl.formatMessage(messages.colDeleted),
          size: 150,
          cell: DeletedCell,
        },
        createUserColumn<OrphanedTreeRow>({
          id: 'deletedBy',
          header: intl.formatMessage(messages.colDeletedBy),
          size: 150,
          user: (row) => row.deletedByUser,
        }),
        restoreActionsColumn(intl, canRestore, onRestore),
      ]),
    [intl, onRestore],
  )

  const count = useDataGridCount(messages.deletedCount, totalCount, rows.length)

  return (
    <Dialog.GridWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
    >
      <DataGrid.Root<OrphanedTreeRow>
        aria-label={intl.formatMessage(messages.gridLabel)}
        fill
        count={count}
        columns={columns}
        data={treeRows}
        getRowId={getRowId}
        getSubRows={getSubRows}
        fluidColumnId="name"
        defaultExpanded={true}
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
