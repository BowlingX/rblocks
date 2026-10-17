'use client'

import { type ReactNode, useCallback, useMemo, useState } from 'react'

import {
  CloudOff,
  CloudUpload,
  History,
  Pencil,
  Trash2,
  Undo2,
} from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { LinkFieldValue } from '#fields/link/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { documentLocation } from '#cms/references/group-usages.js'
import { isLinkValue } from '#fields/link/helpers.js'
import { isItemReference } from '#fields/reference/helpers.js'
import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  type ExpandedState,
  type RowAction,
  type RowReorder,
  type RowSelectionState,
  type SortingState,
  createActionsColumn,
  createDataGridColumns,
  createDateColumn,
  useDataGridCount,
} from '#ui/data-grid'

import type { CollectionField } from './collection-fields.js'
import type { CollectionRow } from './collection-row.js'
import type { useCollectionItems } from './use-collection-items.js'

import { AssetCell } from './asset-cell.js'
import { titleColumn, useActiveRowProps } from './collection-columns.js'
import { messages as countMessages } from './collection-count.lang.js'
import { messages } from './collection-grid.lang.js'
import { type CollectionTree, subRowsOf } from './collection-tree.js'
import { messages as historyMessages } from './item-history.lang.js'
import { ITEM_STATUS_LABELS, publishKind } from './item-status.js'
import { referencedItemLabel } from './item-title.js'

const NO_IDS: ReadonlySet<string> = new Set()
const ROW_SIZE = 44
const ASSET_ROW_SIZE = 56
const STATUS_BADGE = {
  draft: { variant: 'neutral', label: ITEM_STATUS_LABELS.draft },
  published: { variant: 'success', label: ITEM_STATUS_LABELS.published },
  changed: { variant: 'info', label: ITEM_STATUS_LABELS.changed },
  publishing: { variant: 'info', label: messages.statusPublishing },
  unpublishing: { variant: 'warning', label: messages.statusUnpublishing },
} as const

function badgeStatus({ status, pendingOperation }: CollectionRow) {
  if (pendingOperation === 'unpublish') return 'unpublishing'
  if (status === 'draft' && pendingOperation === 'publish_content') {
    return 'publishing'
  }
  return status ?? 'draft'
}

export interface CollectionRowActions {
  onOpen: (row: CollectionRow) => void
  onHistory?: (row: CollectionRow) => void
  onDelete?: (row: CollectionRow) => void
  /** Queues the draft for the next publish, or drops a queued unpublish of a live item. */
  onPublish?: (row: CollectionRow) => void
  onUnpublish?: (row: CollectionRow) => void
}

const fieldValue = (row: CollectionRow, key: string) =>
  (row.draftData as Record<string, unknown> | null)?.[key]

function StatusCell({ row }: CellContext<CollectionRow, unknown>) {
  const intl = useIntl()
  const badge = STATUS_BADGE[badgeStatus(row.original)]
  return (
    <Badge variant={badge.variant} shape="pill">
      {intl.formatMessage(badge.label)}
    </Badge>
  )
}

function formatField(intl: IntlShape, field: CollectionField, value: unknown) {
  if (value === undefined || value === null || value === '') return null
  if (field.kind === 'number') return intl.formatNumber(Number(value))
  if (field.kind === 'boolean') {
    return value ? intl.formatMessage(messages.yes) : null
  }
  return String(value)
}

function referencedTitle(row: CollectionRow, id: string) {
  const item = row.references?.nodes
    .map((node) => (node && 'item' in node ? node.item : null))
    .find((candidate) => candidate?.rowId === id && !candidate.deletedAt)
  return item ? (item.draftTitle ?? null) : undefined
}

function linkedPath(row: CollectionRow, link: LinkFieldValue) {
  const location = row.references?.nodes
    .map((node) =>
      node && 'document' in node ? documentLocation(node.document) : null,
    )
    .find((candidate) => candidate?.documentId === link.id)
  return location?.slugPath ?? link.slugPath
}

function referenceLabel(
  intl: IntlShape,
  field: CollectionField,
  row: CollectionRow,
) {
  const markers = [fieldValue(row, field.key)].flat()
  const labels =
    field.kind === 'link'
      ? markers
          .filter((marker) => isLinkValue(marker))
          .map((marker) => linkedPath(row, marker))
      : markers
          .filter((marker) => isItemReference(marker))
          .map((marker) =>
            referencedItemLabel(intl, referencedTitle(row, marker.id)),
          )
  return labels.join(', ') || null
}

function AssetValueCell({ getValue }: CellContext<CollectionRow, unknown>) {
  return <AssetCell value={getValue()} />
}

function fieldColumn(intl: IntlShape, field: CollectionField) {
  if (field.kind === 'asset') {
    return {
      id: field.key,
      header: field.label,
      accessorFn: (row: CollectionRow) => fieldValue(row, field.key),
      enableSorting: false,
      size: 88,
      cell: AssetValueCell,
    }
  }
  if (field.kind === 'item' || field.kind === 'link') {
    return {
      id: field.key,
      header: field.label,
      accessorFn: (row: CollectionRow) => referenceLabel(intl, field, row),
      enableSorting: false,
      size: 180,
    }
  }
  if (field.kind === 'time') {
    return {
      ...createDateColumn<CollectionRow>({
        id: field.key,
        header: field.label,
        accessorFn: (row) => fieldValue(row, field.key) as string | undefined,
      }),
      enableSorting: field.sortable,
    }
  }
  return {
    id: field.key,
    header: field.label,
    accessorFn: (row: CollectionRow) =>
      formatField(intl, field, fieldValue(row, field.key)),
    enableSorting: field.sortable,
    size: field.kind === 'text' ? 180 : 110,
  }
}

const PUBLISH_ACTIONS = {
  publish: { label: messages.publish, icon: <CloudUpload /> },
  cancelUnpublish: { label: messages.cancelUnpublish, icon: <Undo2 /> },
}

function publishAction(
  intl: IntlShape,
  row: CollectionRow,
  onPublish: (row: CollectionRow) => void,
) {
  const kind = publishKind(row)
  if (!kind) return []
  const { label, icon } = PUBLISH_ACTIONS[kind]
  return [
    {
      id: 'publish',
      label: intl.formatMessage(label),
      icon,
      onSelect: () => onPublish(row),
    },
  ]
}

const unpublishes = (row: CollectionRow) =>
  row.status !== 'draft' && row.pendingOperation !== 'unpublish'

function rowActions(
  intl: IntlShape,
  { onOpen, onHistory, onDelete, onPublish, onUnpublish }: CollectionRowActions,
) {
  return (row: CollectionRow): RowAction[] => [
    {
      id: 'open',
      label: intl.formatMessage(messages.open),
      icon: <Pencil />,
      onSelect: () => onOpen(row),
    },
    ...(onHistory
      ? [
          {
            id: 'history',
            label: intl.formatMessage(historyMessages.history),
            icon: <History />,
            onSelect: () => onHistory(row),
          },
        ]
      : []),
    ...(onPublish ? publishAction(intl, row, onPublish) : []),
    ...(onUnpublish && unpublishes(row)
      ? [
          {
            id: 'unpublish',
            label: intl.formatMessage(messages.unpublish),
            icon: <CloudOff />,
            onSelect: () => onUnpublish(row),
          },
        ]
      : []),
    ...(onDelete
      ? [
          {
            id: 'delete',
            label: intl.formatMessage(messages.delete),
            icon: <Trash2 />,
            tone: 'destructive' as const,
            onSelect: () => onDelete(row),
          },
        ]
      : []),
  ]
}

interface ColumnOptions {
  collection: CollectionSchema
  fields: readonly CollectionField[]
  actions: CollectionRowActions
  tree: boolean
}

function buildColumns(
  intl: IntlShape,
  { collection, fields, actions, tree }: ColumnOptions,
) {
  return createDataGridColumns<CollectionRow>([
    titleColumn(collection, fields, tree),
    ...(collection.publishable
      ? [
          {
            id: 'status',
            header: intl.formatMessage(messages.colStatus),
            size: 100,
            enableSorting: false,
            cell: StatusCell,
          },
        ]
      : []),
    ...fields
      .filter(
        (field) =>
          field.key !== collection.titleField &&
          !(tree && field.key === collection.parentField),
      )
      .map((field) => fieldColumn(intl, field)),
    createDateColumn<CollectionRow>({
      id: '$updatedAt',
      header: intl.formatMessage(messages.colUpdated),
      accessorFn: (row) => row.updatedAt,
      sortDescFirst: true,
    }),
    createActionsColumn(rowActions(intl, actions)),
  ])
}

type CollectionList = Pick<
  ReturnType<typeof useCollectionItems>,
  | 'items'
  | 'totalCount'
  | 'loading'
  | 'loadingMore'
  | 'refresh'
  | 'hasNextPage'
  | 'loadMore'
>

export interface CollectionGridProps {
  collection: CollectionSchema
  fields: readonly CollectionField[]
  list: CollectionList
  searching: boolean
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  /** The item open in the detail panel. */
  activeId: string | null
  actions: CollectionRowActions
  /** Enables checkbox selection, e.g. for bulk deletes. */
  rowSelection?: RowSelectionState
  onRowSelectionChange?: (selection: RowSelectionState) => void
  /** Enables dragging rows to a new place in the manual order. */
  onReorder?: (move: RowReorder<CollectionRow>) => void
  reorderDisabled?: boolean
  /** Rendered over the grid inside its frame, e.g. a host for the item drawer. */
  overlay?: ReactNode
  /** The rows of a tree collection, shown as a tree in place of `list.items`. */
  tree?: CollectionTree
  'aria-label': string
}

const rowId = (row: CollectionRow) => row.rowId

function useTreeData(tree: CollectionTree | undefined, items: CollectionRow[]) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(NO_IDS)
  const parents = useMemo(
    () =>
      [...(tree?.byId.values() ?? [])]
        .filter((row) => row.subRows.length > 0)
        .map((row) => row.rowId),
    [tree],
  )
  const expanded = useMemo<ExpandedState>(
    () =>
      Object.fromEntries(
        parents.filter((id) => !collapsed.has(id)).map((id) => [id, true]),
      ),
    [parents, collapsed],
  )
  const onExpandedChange = useCallback(
    (next: ExpandedState) =>
      setCollapsed(new Set(parents.filter((id) => next !== true && !next[id]))),
    [parents],
  )
  return tree
    ? {
        data: tree.roots,
        getSubRows: subRowsOf,
        enableExpanding: true,
        enableSubRowSelection: false,
        expanded,
        onExpandedChange,
      }
    : { data: items }
}

function useColumns(
  collection: CollectionSchema,
  fields: readonly CollectionField[],
  actions: CollectionRowActions,
  tree: boolean,
) {
  const intl = useIntl()
  return useMemo(
    () => buildColumns(intl, { collection, fields, actions, tree }),
    [intl, collection, fields, actions, tree],
  )
}

const rowSizeOf = (fields: readonly CollectionField[]) =>
  fields.some((field) => field.kind === 'asset') ? ASSET_ROW_SIZE : ROW_SIZE

function useGridCopy(list: CollectionList, searching: boolean) {
  const intl = useIntl()
  const count = useDataGridCount(
    searching ? countMessages.searchResults : countMessages.items,
    list.totalCount,
    list.items.length,
  )
  const emptyState = intl.formatMessage(
    searching ? messages.noResults : messages.empty,
  )
  return { count, emptyState }
}

/** A collection's items with columns derived from its fields, server-side sorting and paging, row actions and drag-to-reorder. */
export function CollectionGrid({
  collection,
  fields,
  list,
  searching,
  sorting,
  onSortingChange,
  activeId,
  actions,
  rowSelection,
  onRowSelectionChange,
  onReorder,
  reorderDisabled,
  overlay,
  tree,
  'aria-label': ariaLabel,
}: CollectionGridProps) {
  const columns = useColumns(collection, fields, actions, Boolean(tree))
  const getRowProps = useActiveRowProps(activeId, actions.onOpen)
  const treeData = useTreeData(tree, list.items)
  const { count, emptyState } = useGridCopy(list, searching)
  return (
    <DataGrid.Root<CollectionRow>
      aria-label={ariaLabel}
      columns={columns}
      getRowId={rowId}
      {...treeData}
      enableRowSelection={onRowSelectionChange !== undefined}
      rowSelection={rowSelection}
      onRowSelectionChange={onRowSelectionChange}
      fluidColumnId={collection.titleField}
      manualSorting
      sorting={sorting}
      onSortingChange={onSortingChange}
      isLoading={list.loading}
      isLoadingMore={list.loadingMore}
      {...list.refresh}
      hasNextPage={list.hasNextPage}
      onLoadMore={list.loadMore}
      estimateRowSize={rowSizeOf(fields)}
      emptyState={emptyState}
      getRowProps={getRowProps}
      onRowReorder={onReorder}
      rowReorderDisabled={reorderDisabled}
      overlay={overlay}
      count={count}
      fill
    />
  )
}
