'use client'

import { createContext, type ReactNode, useCallback, use, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { OrphanedDocumentRow } from '#cms/restore'

import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  ExpandToggle,
  createCustomActionsColumn,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { truncate } from '#ui/shared/truncate.js'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { type OrphanedTreeRow, buildOrphanTree } from './build-orphan-tree.js'
import { RestoreActionButton } from './restore-action-button.js'
import { messages } from './restore-deleted-dialog.lang.js'
import styles from './restore-deleted-dialog.module.css'
import { RestoreGridDialog } from './restore-grid-dialog.js'

interface RestoreRowContextValue {
  restoringId: string | null
  onRestore: (row: OrphanedDocumentRow) => void
}

const RestoreRowContext = createContext<RestoreRowContextValue | null>(null)

const getRowId = (row: OrphanedTreeRow) => row.nodeId ?? row.documentId ?? ''
const getSubRows = (row: OrphanedTreeRow) => row.subRows

function rowLabel(row: OrphanedDocumentRow, untitled: string) {
  return row.lastKnownName?.trim() || row.lastKnownSlugPath || untitled
}

function NameCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return (
    <div className={styles['nameCell']}>
      <ExpandToggle row={row} />
      <span className={truncate()}>
        {rowLabel(row.original, intl.formatMessage(messages.untitled))}
      </span>
    </div>
  )
}

function PathCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const path = row.original.lastKnownSlugPath
  if (!path) return null
  return (
    <Badge className={styles['path']} title={path}>
      <span className={truncate()}>{path}</span>
    </Badge>
  )
}

function KindCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return (
    <span>
      {row.original.tree === 'symbol'
        ? intl.formatMessage(messages.kindSymbol)
        : row.original.tree === 'template'
          ? intl.formatMessage(messages.kindTemplate)
          : intl.formatMessage(messages.kindDocument)}
    </span>
  )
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
  return <span>{intl.formatDate(deletedAt, DATETIME_DISPLAY_FORMAT)}</span>
}

function RestoreActionCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const ctx = use(RestoreRowContext)
  const node = row.original
  const busy = node.nodeId != null && ctx?.restoringId === node.nodeId
  const handleClick = useCallback(() => {
    if (node.nodeId && node.tree) ctx?.onRestore(node)
  }, [ctx, node])
  return (
    <RestoreActionButton
      busy={busy}
      disabled={!node.nodeId || !node.tree}
      onClick={handleClick}
    />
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
  restoringId: string | null
  onRestore: (row: OrphanedDocumentRow) => void
  children?: ReactNode
}

export function RestoreDeletedDialogView({
  open,
  onOpenChange,
  rows,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  restoringId,
  onRestore,
  children,
}: RestoreDeletedDialogViewProps) {
  const intl = useIntl()

  const ctxValue = useMemo<RestoreRowContextValue>(
    () => ({ restoringId, onRestore }),
    [restoringId, onRestore],
  )

  const treeRows = useMemo(() => buildOrphanTree(rows), [rows])

  const columns = useMemo(
    () =>
      createDataGridColumns<OrphanedTreeRow>([
        {
          id: 'name',
          header: intl.formatMessage(messages.colName),
          cell: NameCell,
        },
        {
          id: 'path',
          header: intl.formatMessage(messages.colPath),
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
          size: 170,
          cell: DeletedCell,
        },
        createUserColumn<OrphanedTreeRow>({
          id: 'deletedBy',
          header: intl.formatMessage(messages.colDeletedBy),
          size: 150,
          user: (row) => row.deletedByUser,
        }),
        createCustomActionsColumn(RestoreActionCell, 120),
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
      <RestoreRowContext.Provider value={ctxValue}>
        <DataGrid.Root<OrphanedTreeRow>
          aria-label={intl.formatMessage(messages.gridLabel)}
          className={styles['grid']}
          columns={columns}
          data={treeRows}
          getRowId={getRowId}
          getSubRows={getSubRows}
          defaultExpanded={true}
          isLoading={loading}
          onLoadMore={onLoadMore}
          hasNextPage={hasNextPage}
          isLoadingMore={loadingMore}
          emptyState={intl.formatMessage(messages.empty)}
          estimateRowSize={44}
        />
      </RestoreRowContext.Provider>
      {children}
    </RestoreGridDialog>
  )
}
