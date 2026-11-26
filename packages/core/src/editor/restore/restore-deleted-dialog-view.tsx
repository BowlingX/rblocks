'use client'

import { useMemo } from 'react'

import { Folder, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { type OrphanedDocumentRow, canPurgeTree } from '#cms/restore'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import {
  type CellContext,
  ExpandToggle,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { truncate } from '#ui/shared/truncate.js'
import {
  DATETIME_COMPACT_FORMAT,
  DATETIME_DISPLAY_FORMAT,
} from '#utils/format-datetime.js'

import { type OrphanedTreeRow, buildOrphanTree } from './build-orphan-tree.js'
import { messages } from './restore-deleted-dialog.lang.js'
import styles from './restore-deleted-dialog.module.css'
import { isFolder, orphanLabel } from './restore-deleted-format.js'
import {
  type RestoreGridDialogProps,
  RestoreGridDialog,
} from './restore-grid-dialog.js'
import { purgeRowAction, restoreRowAction } from './restore-row-action.js'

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
      {intl.formatMessage(
        row.original.wasPublished
          ? messages.publishedYes
          : messages.publishedNo,
      )}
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

type RowHandler = (row: OrphanedDocumentRow) => void

export interface RestoreDeletedDialogViewProps extends RestoreGridDialogProps {
  rows: OrphanedDocumentRow[]
  onRestore: RowHandler
  /** Offers "Delete permanently" on the rows whose tree supports it. */
  onPurge?: RowHandler
  /** Offers "Empty trash" in the footer while items are listed. */
  onEmptyTrash?: () => void
}

function useOrphanColumns(onRestore: RowHandler, onPurge?: RowHandler) {
  const intl = useIntl()
  return useMemo(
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
        createActionsColumn<OrphanedTreeRow>((row) => {
          if (!canRestore(row)) return []
          const restore = restoreRowAction(intl, () => onRestore(row))
          return onPurge && canPurgeTree(row.tree)
            ? [restore, purgeRowAction(intl, () => onPurge(row))]
            : [restore]
        }),
      ]),
    [intl, onRestore, onPurge],
  )
}

export function RestoreDeletedDialogView({
  rows,
  onRestore,
  onPurge,
  onEmptyTrash,
  ...props
}: RestoreDeletedDialogViewProps) {
  const intl = useIntl()
  const treeRows = useMemo(() => buildOrphanTree(rows), [rows])
  const columns = useOrphanColumns(onRestore, onPurge)

  return (
    <RestoreGridDialog<OrphanedTreeRow>
      {...props}
      actions={
        onEmptyTrash && rows.length > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            startIcon={<Trash2 />}
            onClick={onEmptyTrash}
          >
            {intl.formatMessage(messages.emptyTrash)}
          </Button>
        ) : null
      }
      messages={messages}
      countMessage={messages.deletedCount}
      loadedCount={rows.length}
      columns={columns}
      data={treeRows}
      getRowId={getRowId}
      getSubRows={getSubRows}
      fluidColumnId="name"
    />
  )
}
