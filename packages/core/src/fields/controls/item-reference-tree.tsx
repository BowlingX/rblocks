'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { ItemTreeNode } from '#cms/collections/use-collection-tree-source.jsx'
import type { TreeDataSource } from '#ui/tree'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { useEditedItemId } from '#cms/collections/collection-item-context.js'
import { useRefetchOnCollectionChange } from '#cms/collections/collection-versions.js'
import { ITEM_STATUS_LABELS } from '#cms/collections/item-status.js'
import {
  itemPathLabel,
  referencedItemLabel,
  rowPathLabel,
} from '#cms/collections/item-title.js'
import {
  CollectionItemCountQuery,
  ItemReferenceOptionsQuery,
} from '#cms/collections/operations.js'
import { useCollectionTreeSource } from '#cms/collections/use-collection-tree-source.jsx'
import { messages as comboboxMessages } from '#ui/form/combobox/combobox.lang.js'
import { TreeSelect } from '#ui/form/tree-select'

import { type ItemPickerProps, selectedIds } from './item-selection.js'

/** Most items a tree collection's picker loads to show them as a tree; larger ones pick through search. */
export const TREE_PICKER_MAX = 5000

const NO_ITEMS: TreeDataSource<ItemTreeNode> = {
  getChildren: () => [],
  getParent: () => null,
  getNode: () => null,
}

/** How a reference field into `collection` picks: as a tree while the collection is a tree of at most `TREE_PICKER_MAX` items, with publish statuses unless the collection has no publish flow. */
export function useItemPickerMode(collection: string) {
  const target = useOptionalWorkspaceConfig()?.collections?.[collection]
  const tree = target?.parentField !== undefined
  const { data } = useQuery(CollectionItemCountQuery, {
    variables: { name: collection },
    skip: !tree,
  })
  const count = data?.collectionByName?.itemCount
  return {
    tree,
    asTree: tree && (count == null || count <= TREE_PICKER_MAX),
    icon: target?.icon,
    statuses: target ? Boolean(target.publishable) : true,
  }
}

export type ItemPickerMode = ReturnType<typeof useItemPickerMode>

/** Path labels of the picked items, read on their own so they follow changes while the tree is not read. */
function usePickedLabels(collection: string, ids: string[]) {
  const intl = useIntl()
  const unread = ids.length === 0
  const { data, loading, refetch } = useQuery(ItemReferenceOptionsQuery, {
    variables: {
      collection,
      tree: true,
      filter: { $id: { in: ids } },
      first: ids.length,
    },
    skip: unread,
  })
  useRefetchOnCollectionChange(collection, refetch, unread)
  const rows = data?.collectionItemsList
  const labels = useMemo(
    () =>
      new Map(
        (rows ?? []).flatMap((row) =>
          row ? [[row.rowId, rowPathLabel(intl, row)] as const] : [],
        ),
      ),
    [rows, intl],
  )
  return { labels, loading }
}

/** The labels of a collection tree's nodes: titles, the picked items' paths and, with `statuses`, publish statuses. */
function useItemTreeLabels(
  collection: string,
  dataSource: TreeDataSource<ItemTreeNode> | null,
  ids: string[],
  statuses: boolean,
) {
  const intl = useIntl()
  const { labels, loading } = usePickedLabels(collection, ids)
  const getNodeLabel = useCallback(
    (node: ItemTreeNode) => referencedItemLabel(intl, node.name),
    [intl],
  )
  const getSelectedLabel = useCallback(
    (node: ItemTreeNode) =>
      labels.get(node.id) ??
      itemPathLabel(
        intl,
        node.pathIds.map((pathId) => dataSource?.getNode(pathId)?.name),
      ),
    [labels, intl, dataSource],
  )
  const getNodeDescription = useCallback(
    (node: ItemTreeNode) => intl.formatMessage(ITEM_STATUS_LABELS[node.status]),
    [intl],
  )
  const getMissingNodeLabel = useCallback(
    (nodeId: string) =>
      labels.get(nodeId) ??
      (loading
        ? intl.formatMessage(comboboxMessages.resolving)
        : referencedItemLabel(intl)),
    [labels, loading, intl],
  )
  return {
    getNodeLabel,
    getSelectedLabel,
    getNodeDescription: statuses ? getNodeDescription : undefined,
    getMissingNodeLabel,
  }
}

/** Picks items of a tree collection from its draft tree, read on first open and again on later opens after changes, with their status under each title; the edited item and the items below it show disabled. */
export function ItemTreeSelect({
  collection,
  mode,
  value,
  multiple,
  onChange,
  maxItems,
  ...rest
}: ItemPickerProps & { mode: ItemPickerMode }) {
  const editedId = useEditedItemId(collection)
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next)
    if (next) setOpened(true)
  }, [])
  const { dataSource } = useCollectionTreeSource(collection, !opened, !open)
  const ids = useMemo(() => selectedIds(value), [value])
  const labels = useItemTreeLabels(collection, dataSource, ids, mode.statuses)
  const isNodeDisabled = useCallback(
    (node: ItemTreeNode) =>
      editedId !== null && node.pathIds.includes(editedId),
    [editedId],
  )
  const getNodeIcon = useCallback(() => mode.icon, [mode.icon])
  const common = {
    ...rest,
    ...labels,
    dataSource: dataSource ?? NO_ITEMS,
    loading: dataSource === null,
    onOpenChange: handleOpenChange,
    getNodeIcon,
    isNodeDisabled,
    clearable: true,
  }
  return multiple ? (
    <TreeSelect
      {...common}
      multiple
      selectionMode="independent"
      maxItems={maxItems}
      value={ids}
      onValueChange={onChange}
    />
  ) : (
    <TreeSelect
      {...common}
      value={typeof value === 'string' ? value : null}
      onValueChange={onChange}
    />
  )
}
