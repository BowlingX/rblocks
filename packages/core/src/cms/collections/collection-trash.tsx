'use client'

import { useCallback, useMemo, useState } from 'react'

import { ArchiveRestore, ArrowLeft, Trash2 } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'
import type { RowAction, RowSelectionState } from '#ui/data-grid'

import { UsageConfirm } from '#cms/references'
import { restoreRowAction } from '#editor/restore'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import {
  createActionsColumn,
  createDataGridColumns,
  createDateColumn,
  createUserColumn,
  DataGrid,
  useDataGridCount,
} from '#ui/data-grid'
import { ListToolbar } from '#ui/list-toolbar'
import { Text } from '#ui/text'
import { useToast } from '#ui/toast'

import type { CollectionMutations } from './use-collection-mutations.js'

import { titleColumn, useActiveRowProps } from './collection-columns.js'
import { messages as countMessages } from './collection-count.lang.js'
import { collectionFields } from './collection-fields.js'
import { rowIds } from './collection-row.js'
import {
  collectionTree,
  subRowsOf,
  topmost,
  trashPaths,
} from './collection-tree.js'
import { messages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { ItemRestoreConflictDialog } from './item-restore-conflict-dialog.js'
import { ItemRestoreLocationDialog } from './item-restore-location-dialog.js'
import { type DeletedRow, useDeletedItems } from './use-deleted-items.js'
import { usePurgeAction } from './use-item-actions.js'
import { restoreOutcome, useItemRestore } from './use-item-restore.js'

export interface CollectionTrashProps {
  collection: CollectionSchema
  mutations: CollectionMutations
  readOnly: boolean
  activeId: string | null
  onOpenItem: (itemId: string) => void
  onExit: () => void
  /** Receives the element over the grid that the item drawer renders into. */
  drawerHostRef: (element: HTMLElement | null) => void
}

interface TrashHandlers {
  onRestore: (row: DeletedRow) => void
  onPurge: (rows: readonly DeletedRow[]) => void
}

const NO_SELECTION: RowSelectionState = {}

const rowId = (row: DeletedRow) => row.rowId

/** Live items go once their deletion is published; only the others can be deleted permanently. */
const isLive = (row: DeletedRow) => row.publishedAt != null

function LiveCell({ row }: { row: { original: DeletedRow } }) {
  const intl = useIntl()
  return isLive(row.original) ? (
    <Badge variant="info" shape="pill">
      {intl.formatMessage(messages.liveUntilPublished)}
    </Badge>
  ) : null
}

/** Restores rows one after another, so each claims its unique values in order; rows whose values another item took, or whose parent is gone, stay in the trash. */
async function restoreEach(
  mutations: CollectionMutations,
  rows: readonly DeletedRow[],
) {
  let skipped = 0
  for (const row of rows) {
    try {
      // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- restores claim unique values in order
      await mutations.restore(row)
    } catch (cause) {
      if (restoreOutcome(cause).kind === 'failed') throw cause
      skipped += 1
    }
  }
  return { restored: rows.length - skipped, skipped }
}

function useRestoreAll(mutations: CollectionMutations) {
  const intl = useIntl()
  const toast = useToast()
  const fail = useFailureToast(messages.restoreFailed)
  return useCallback(
    async (rows: readonly DeletedRow[]) => {
      try {
        const { restored, skipped } = await restoreEach(mutations, rows)
        if (restored > 0) {
          toast.add({
            title: intl.formatMessage(messages.restored, { count: restored }),
            type: 'success',
          })
        }
        if (skipped > 0) {
          toast.add({
            title: intl.formatMessage(messages.restoreSkipped, {
              count: skipped,
            }),
          })
        }
      } catch (error) {
        fail(error)
      }
    },
    [mutations, toast, intl, fail],
  )
}

function trashRowActions(
  intl: IntlShape,
  readOnly: boolean,
  { onRestore, onPurge }: TrashHandlers,
) {
  return (row: DeletedRow): RowAction[] =>
    readOnly
      ? []
      : [
          restoreRowAction(intl, () => onRestore(row)),
          ...(isLive(row)
            ? []
            : [
                {
                  id: 'purge',
                  label: intl.formatMessage(messages.deletePermanently),
                  icon: <Trash2 />,
                  tone: 'destructive' as const,
                  onSelect: () => onPurge([row]),
                },
              ]),
        ]
}

function trashColumns(
  intl: IntlShape,
  collection: CollectionSchema,
  readOnly: boolean,
  handlers: TrashHandlers,
) {
  return createDataGridColumns<DeletedRow>([
    titleColumn<DeletedRow>(
      collection,
      collectionFields(collection),
      collection.parentField !== undefined,
    ),
    ...(collection.publishable
      ? [{ id: 'live', header: '', size: 150, cell: LiveCell }]
      : []),
    createDateColumn<DeletedRow>({
      id: 'deletedAt',
      header: intl.formatMessage(messages.colDeleted),
      accessorFn: (row) => row.deletedAt,
      withTime: true,
    }),
    createUserColumn<DeletedRow>({
      id: 'deletedBy',
      header: intl.formatMessage(messages.colDeletedBy),
      size: 150,
      user: (row) => row.deletedByUser,
    }),
    createActionsColumn(trashRowActions(intl, readOnly, handlers)),
  ])
}

function TrashToolbar({
  selected,
  readOnly,
  onExit,
  onRestoreSelected,
  onPurgeSelected,
}: {
  selected: readonly DeletedRow[]
  readOnly: boolean
  onExit: () => void
  onRestoreSelected: () => void
  onPurgeSelected: () => void
}) {
  const intl = useIntl()
  const purgeable = selected.length > 0 && !selected.some((row) => isLive(row))
  return (
    <ListToolbar
      search={
        <div className={styles['trashHeading']}>
          <Button
            size="sm"
            variant="ghost"
            startIcon={<ArrowLeft />}
            onClick={onExit}
          >
            {intl.formatMessage(messages.backToItems)}
          </Button>
          <Text render={<span />} size="sm" bold>
            {intl.formatMessage(messages.trash)}
          </Text>
        </div>
      }
      actions={
        readOnly || selected.length === 0 ? null : (
          <>
            <Button
              size="sm"
              variant="ghost"
              startIcon={<ArchiveRestore />}
              onClick={onRestoreSelected}
            >
              {intl.formatMessage(messages.restoreSelected)}
            </Button>
            {purgeable ? (
              <Button
                size="sm"
                variant="ghost"
                startIcon={<Trash2 />}
                onClick={onPurgeSelected}
              >
                {intl.formatMessage(messages.deleteSelectedPermanently)}
              </Button>
            ) : null}
          </>
        )
      }
    />
  )
}

function useTrashSelection(
  rows: readonly DeletedRow[],
  restoreAll: (rows: readonly DeletedRow[]) => Promise<void>,
  onPurge: (rows: readonly DeletedRow[]) => void,
) {
  const [selection, setSelection] = useState<RowSelectionState>(NO_SELECTION)
  const selected = useMemo(
    () => rows.filter((row) => selection[row.rowId]),
    [rows, selection],
  )
  const restoreSelected = useCallback(() => {
    void restoreAll(topmost(selected)).then(() => setSelection(NO_SELECTION))
  }, [restoreAll, selected])
  const purgeSelected = useCallback(
    () => onPurge(selected),
    [onPurge, selected],
  )
  return { selection, setSelection, selected, restoreSelected, purgeSelected }
}

/** The rows and grid data of the trash: in a tree, rows nest below the row they were deleted with. */
function useTrashTree(
  collection: CollectionSchema,
  rows: readonly DeletedRow[],
) {
  const { parentField } = collection
  return useMemo(() => {
    if (parentField === undefined) {
      return { rows, grid: { data: rows as DeletedRow[] } }
    }
    const placed = trashPaths(rows, parentField)
    return {
      rows: placed,
      grid: {
        data: collectionTree(placed).roots,
        getSubRows: subRowsOf<DeletedRow>,
        enableExpanding: true,
        enableSubRowSelection: false,
      },
    }
  }, [parentField, rows])
}

/** A collection's deleted items: restore them, single or in bulk, or delete those that are not live permanently. In a tree, items deleted together nest below the item they were deleted with and come back with it. */
export function CollectionTrash({
  collection,
  mutations,
  readOnly,
  activeId,
  onOpenItem,
  onExit,
  drawerHostRef,
}: CollectionTrashProps) {
  const intl = useIntl()
  const list = useDeletedItems(collection.name)
  const trash = useTrashTree(collection, list.rows)
  const { restore, conflictDialog, locationDialog } = useItemRestore(
    collection,
    mutations,
  )
  const purge = usePurgeAction<DeletedRow>(collection, mutations)
  const restoreAll = useRestoreAll(mutations)
  const { selection, setSelection, selected, restoreSelected, purgeSelected } =
    useTrashSelection(trash.rows, restoreAll, purge.request)
  const columns = useMemo(
    () =>
      trashColumns(intl, collection, readOnly, {
        onRestore: restore,
        onPurge: purge.request,
      }),
    [intl, collection, readOnly, restore, purge.request],
  )
  const openRow = useCallback(
    (row: DeletedRow) => onOpenItem(row.rowId),
    [onOpenItem],
  )
  const getRowProps = useActiveRowProps(activeId, openRow)
  const count = useDataGridCount(
    countMessages.items,
    list.totalCount,
    list.rows.length,
  )
  const purgeIds = useMemo(() => rowIds(purge.subject), [purge.subject])
  return (
    <div className={styles['items']}>
      <TrashToolbar
        selected={selected}
        readOnly={readOnly}
        onExit={onExit}
        onRestoreSelected={restoreSelected}
        onPurgeSelected={purgeSelected}
      />
      <DataGrid.Root<DeletedRow>
        aria-label={intl.formatMessage(messages.trash)}
        columns={columns}
        {...trash.grid}
        getRowId={rowId}
        enableRowSelection={!readOnly}
        rowSelection={selection}
        onRowSelectionChange={setSelection}
        fluidColumnId={collection.titleField}
        isLoading={list.loading}
        isLoadingMore={list.loadingMore}
        {...list.refresh}
        hasNextPage={list.hasNextPage}
        onLoadMore={list.loadMore}
        estimateRowSize={44}
        emptyState={intl.formatMessage(messages.trashEmpty)}
        getRowProps={getRowProps}
        overlay={<div ref={drawerHostRef} className={styles['drawerHost']} />}
        count={count}
        fill
      />
      <UsageConfirm {...purge.dialog} itemIds={purgeIds} />
      <ItemRestoreConflictDialog {...conflictDialog} />
      <ItemRestoreLocationDialog {...locationDialog} />
    </div>
  )
}
