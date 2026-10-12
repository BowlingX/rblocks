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
  type CollectionTree,
  type CollectionTreeRow,
  collectionTree,
  siblingMove,
  topmost,
} from './collection-tree.js'
import { messages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { useCollectionItems } from './use-collection-items.js'
import { useItemActions } from './use-item-actions.js'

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
) {
  const confirms = useItemActions(collection, mutations)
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

/** The grid's items, as a tree while a tree collection is neither sorted nor searched. */
function useGridItems(
  collection: CollectionSchema,
  sorting: SortingState,
  search: string,
) {
  const parentField =
    sorting.length === 0 && search.trim() === ''
      ? (collection.parentField ?? null)
      : null
  const list = useCollectionItems(collection, sorting, search, parentField)
  const tree = useMemo(
    () => (parentField ? collectionTree(list.items) : null),
    [parentField, list.items],
  )
  return { list, tree }
}

/** Moves a dropped row, among its siblings in a tree. */
function useReorder(
  mutations: CollectionMutations,
  tree: CollectionTree | null,
  hasNextPage: boolean,
) {
  const moveFailed = useFailureToast(messages.moveFailed)
  return useCallback(
    (move: RowReorder<CollectionRow>) => {
      const placed = tree
        ? siblingMove(move as RowReorder<CollectionTreeRow>, tree)
        : move
      if (placed) mutations.move(placed, hasNextPage).catch(moveFailed)
    },
    [tree, mutations, hasNextPage, moveFailed],
  )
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
  const { list, tree } = useGridItems(collection, sorting, search)

  const changeSearch = useCallback((next: string) => {
    setSearch(next)
    setSelection(NO_SELECTION)
  }, [])
  const changeSorting = useCallback((next: SortingState) => {
    setSorting(next)
    setSelection(NO_SELECTION)
  }, [])

  const handleReorder = useReorder(mutations, tree, list.hasNextPage)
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
  return { search, setSearch: changeSearch, selectedRows, grid }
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
  const { search, setSearch, selectedRows, grid } = useCollectionGrid(
    collection,
    mutations,
    readOnly,
  )
  const { actions, confirms } = useRowActions(
    collection,
    mutations,
    readOnly,
    onOpenItem,
  )
  const { request: requestRemove } = confirms.remove
  const deleteSelected = useCallback(
    () => requestRemove(topmost(selectedRows)),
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
