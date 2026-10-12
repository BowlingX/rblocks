'use client'

import { useCallback, useMemo, useState } from 'react'

import type { CollectionSchema } from '#schema/collection.js'
import type { RowReorder, RowSelectionState, SortingState } from '#ui/data-grid'

import { UsageConfirm } from '#cms/references'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { Dialog } from '#ui/dialog'

import type { CollectionMutations } from './use-collection-mutations.js'

import { collectionFields } from './collection-fields.js'
import { CollectionGrid, type CollectionRowActions } from './collection-grid.js'
import { type CollectionRow, rowIds } from './collection-row.js'
import { CollectionToolbar } from './collection-toolbar.js'
import {
  type CollectionTreeRow,
  collectionTree,
  deepestFirst,
  siblingMove,
  TREE_ITEMS_MAX,
} from './collection-tree.js'
import { messages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { useCollectionCounts } from './use-collection-counts.js'
import { type ItemsMode, useCollectionItems } from './use-collection-items.js'
import { useItemActions, type WriteStages } from './use-item-actions.js'

const NO_SORTING: SortingState = []
const NO_SELECTION: RowSelectionState = {}

export interface CollectionItemsProps {
  collection: CollectionSchema
  mutations: CollectionMutations
  activeId: string | null
  readOnly: boolean
  onOpenItem: (itemId: string) => void
  onNewItem: () => void
  onShowTrash: () => void
  /** Receives the element over the grid, inside its frame, that the item drawer renders into. */
  drawerHostRef: (element: HTMLElement | null) => void
  /** Fields of other collections that lose their references to deleted items. */
  removedFrom: readonly string[]
}

function useRowActions(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  readOnly: boolean,
  onOpenItem: (itemId: string) => void,
  removeStages: WriteStages<CollectionRow> | undefined,
) {
  const confirms = useItemActions(collection, mutations, removeStages)
  const { request: requestRemove } = confirms.remove
  const { request: requestUnpublish } = confirms.unpublish
  const unpublishable = collection.publishable && !readOnly
  const actions = useMemo<CollectionRowActions>(
    () => ({
      onOpen: (row) => onOpenItem(row.rowId),
      onDelete: readOnly ? undefined : (row) => requestRemove([row]),
      onUnpublish: unpublishable ? requestUnpublish : undefined,
    }),
    [readOnly, unpublishable, onOpenItem, requestRemove, requestUnpublish],
  )
  return { actions, confirms }
}

/** The parent field while a tree collection shows as a tree: unsorted, unsearched and small enough to load whole; pending until its count is known. */
function useTreeMode(
  collection: CollectionSchema,
  sorting: SortingState,
  searching: boolean,
): ItemsMode {
  const count = useCollectionCounts().get(collection.name) ?? null
  const { parentField } = collection
  if (parentField === undefined || searching || sorting.length > 0) return {}
  return {
    tree: count !== null && count <= TREE_ITEMS_MAX ? parentField : null,
    skip: count === null,
  }
}

function useCollectionGrid(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  readOnly: boolean,
) {
  const [sorting, setSorting] = useState<SortingState>(NO_SORTING)
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState<RowSelectionState>(NO_SELECTION)
  const searching = search.trim() !== ''
  const mode = useTreeMode(collection, sorting, searching)
  const list = useCollectionItems(collection, sorting, search, mode)
  const moveFailed = useFailureToast(messages.moveFailed)
  const parentField = mode.tree
  const tree = useMemo(
    () => (parentField ? collectionTree(list.items, parentField) : null),
    [parentField, list.items],
  )

  const changeSearch = useCallback((next: string) => {
    setSearch(next)
    setSelection(NO_SELECTION)
  }, [])
  const changeSorting = useCallback((next: SortingState) => {
    setSorting(next)
    setSelection(NO_SELECTION)
  }, [])

  const { hasNextPage } = list
  const handleReorder = useCallback(
    (move: RowReorder<CollectionRow>) => {
      const placed = tree
        ? siblingMove(move as RowReorder<CollectionTreeRow>, tree)
        : move
      if (placed) mutations.move(placed, hasNextPage).catch(moveFailed)
    },
    [tree, mutations, hasNextPage, moveFailed],
  )
  const removeStages = useMemo(
    () =>
      tree
        ? (rows: readonly CollectionRow[]) => deepestFirst(rows, tree)
        : undefined,
    [tree],
  )
  const selectedRows = useMemo(
    () => list.items.filter((row) => selection[row.rowId]),
    [list.items, selection],
  )
  const grid = {
    list,
    searching,
    sorting,
    onSortingChange: changeSorting,
    ...(!readOnly && {
      rowSelection: selection,
      onRowSelectionChange: setSelection,
    }),
    ...(!readOnly && collection.sortable && { onReorder: handleReorder }),
    reorderDisabled: searching,
    ...(tree && { tree }),
  }
  return { search, setSearch: changeSearch, selectedRows, grid, removeStages }
}

/** One collection's toolbar and item grid. */
export function CollectionItems({
  collection,
  mutations,
  activeId,
  readOnly,
  onOpenItem,
  onNewItem,
  onShowTrash,
  drawerHostRef,
  removedFrom,
}: CollectionItemsProps) {
  const fields = useMemo(() => collectionFields(collection), [collection])
  const { search, setSearch, selectedRows, grid, removeStages } =
    useCollectionGrid(collection, mutations, readOnly)
  const { actions, confirms } = useRowActions(
    collection,
    mutations,
    readOnly,
    onOpenItem,
    removeStages,
  )
  const { request: requestRemove } = confirms.remove
  const deleteSelected = useCallback(
    () => requestRemove(selectedRows),
    [requestRemove, selectedRows],
  )
  const removing = confirms.remove.subject
  const removeIds = useMemo(() => rowIds(removing), [removing])
  return (
    <div className={styles['items']}>
      <CollectionToolbar
        collection={collection}
        search={search}
        onSearchChange={setSearch}
        readOnly={readOnly}
        selectedCount={selectedRows.length}
        onDeleteSelected={deleteSelected}
        onNewItem={onNewItem}
        onShowTrash={onShowTrash}
      />
      <CollectionGrid
        {...grid}
        collection={collection}
        fields={fields}
        activeId={activeId}
        actions={actions}
        overlay={<div ref={drawerHostRef} className={styles['drawerHost']} />}
        aria-label={collection.label ?? collection.name}
      />
      <UsageConfirm
        {...confirms.remove.dialog}
        itemIds={removeIds}
        removedFrom={removedFrom}
      />
      <Dialog.Confirm {...confirms.unpublish.dialog} />
    </div>
  )
}
