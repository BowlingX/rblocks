'use client'

import { useCallback, useMemo, useState } from 'react'

import type { CollectionSchema } from '#schema/collection.js'
import type { RowReorder, RowSelectionState, SortingState } from '#ui/data-grid'

import { UsageConfirm } from '#cms/references'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { Dialog } from '#ui/dialog'

import type { CollectionRow } from './collection-row.js'
import type { CollectionMutations } from './use-collection-mutations.js'

import { collectionFields } from './collection-fields.js'
import { CollectionGrid, type CollectionRowActions } from './collection-grid.js'
import { CollectionToolbar } from './collection-toolbar.js'
import { messages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { useCollectionItems } from './use-collection-items.js'
import { useItemActions } from './use-item-actions.js'

const NO_SORTING: SortingState = []
const NO_SELECTION: RowSelectionState = {}

const rowIds = (rows: readonly CollectionRow[] | CollectionRow | null) =>
  rows === null ? null : [rows].flat().map((row) => row.rowId)

export interface CollectionItemsProps {
  collection: CollectionSchema
  mutations: CollectionMutations
  activeId: string | null
  readOnly: boolean
  onOpenItem: (itemId: string) => void
  onNewItem: () => void
  /** Receives the element over the grid, inside its frame, that the item drawer renders into. */
  drawerHostRef: (element: HTMLElement | null) => void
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
      onDelete: readOnly ? undefined : requestRemove,
      onUnpublish: unpublishable ? requestUnpublish : undefined,
    }),
    [readOnly, unpublishable, onOpenItem, requestRemove, requestUnpublish],
  )
  return { actions, confirms }
}

function useCollectionGrid(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  readOnly: boolean,
) {
  const [sorting, setSorting] = useState<SortingState>(NO_SORTING)
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState<RowSelectionState>(NO_SELECTION)
  const list = useCollectionItems(collection, sorting, search)
  const moveFailed = useFailureToast(messages.moveFailed)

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
      mutations.move(move, hasNextPage).catch(moveFailed)
    },
    [mutations, hasNextPage, moveFailed],
  )
  const selectedRows = useMemo(
    () => list.items.filter((row) => selection[row.rowId]),
    [list.items, selection],
  )
  const searching = search.trim() !== ''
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
  drawerHostRef,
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
  const { request: requestRemoveMany } = confirms.removeMany
  const deleteSelected = useCallback(
    () => requestRemoveMany(selectedRows),
    [requestRemoveMany, selectedRows],
  )
  const removing = confirms.remove.subject
  const removingMany = confirms.removeMany.subject
  const removeIds = useMemo(() => rowIds(removing), [removing])
  const removeManyIds = useMemo(() => rowIds(removingMany), [removingMany])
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
      <UsageConfirm {...confirms.remove.dialog} itemIds={removeIds} />
      <UsageConfirm {...confirms.removeMany.dialog} itemIds={removeManyIds} />
      <Dialog.Confirm {...confirms.unpublish.dialog} />
    </div>
  )
}
