'use client'

import { useMemo } from 'react'

import { Folder } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { OrphanedDocumentRow } from '#cms/restore'
import type { TreeKind } from '#gql/graphql.js'

import { Badge } from '#ui/badge'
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
import { EmptyTrashButton } from './empty-trash.js'
import { LiveIcon } from './live-icon.js'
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

function NameIcon({ row }: { row: OrphanedTreeRow }) {
  if (row.isLive) return <LiveIcon folder={isFolder(row)} />
  return isFolder(row) ? <Folder size={16} aria-hidden /> : null
}

function NameCell({ row }: CellContext<OrphanedTreeRow, unknown>) {
  const intl = useIntl()
  return (
    <div className={styles['nameCell']}>
      <ExpandToggle row={row} />
      <NameIcon row={row.original} />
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
  /** The tree the rows were deleted from. */
  tree: TreeKind
  rows: OrphanedDocumentRow[]
  onRestore: RowHandler
  /** Offers "Delete permanently" on the rows that are no longer live. */
  onPurge?: RowHandler
  /** Offers "Empty trash" in the footer while items are listed. */
  onEmptyTrash?: () => void
}

function orphanActions(
  intl: IntlShape,
  row: OrphanedTreeRow,
  onRestore: RowHandler,
  onPurge?: RowHandler,
) {
  if (!canRestore(row)) return []
  const restore = restoreRowAction(intl, () => onRestore(row))
  return onPurge && !row.isLive
    ? [restore, purgeRowAction(intl, () => onPurge(row))]
    : [restore]
}

function useOrphanColumns(
  tree: TreeKind,
  onRestore: RowHandler,
  onPurge?: RowHandler,
) {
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
        ...(tree === 'document'
          ? [
              {
                id: 'published',
                header: intl.formatMessage(messages.colPublished),
                size: 100,
                cell: PublishedCell,
              },
            ]
          : []),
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
        createActionsColumn<OrphanedTreeRow>((row) =>
          orphanActions(intl, row, onRestore, onPurge),
        ),
      ]),
    [intl, tree, onRestore, onPurge],
  )
}

export function RestoreDeletedDialogView({
  tree,
  rows,
  onRestore,
  onPurge,
  onEmptyTrash,
  ...props
}: RestoreDeletedDialogViewProps) {
  const treeRows = useMemo(() => buildOrphanTree(rows), [rows])
  const columns = useOrphanColumns(tree, onRestore, onPurge)

  return (
    <RestoreGridDialog<OrphanedTreeRow>
      {...props}
      actions={
        onEmptyTrash && rows.length > 0 ? (
          <EmptyTrashButton onClick={onEmptyTrash} />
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
