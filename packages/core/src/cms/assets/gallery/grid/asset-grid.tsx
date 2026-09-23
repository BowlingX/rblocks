'use client'

import {
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
  useCallback,
  useMemo,
} from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'
import type { Row } from '#ui/data-grid'

import {
  type CellContext,
  DataGrid,
  type SortingState,
  createCustomActionsColumn,
  createDataGridColumns,
  useDataGridCount,
} from '#ui/data-grid'
import { DRAG_TYPE_ASSET_MOVE, useLabelDragImage } from '#ui/dnd-constants'

import type { AssetGridSelection } from '../gallery-selection.js'
import type { AssetGallerySortState } from '../gallery-state.js'
import type { GalleryUploadRow } from '../gallery-upload-row.js'

import * as AssetCells from './asset-cells.js'
import {
  type AssetGridActions,
  AssetGridActionsContext,
} from './asset-grid-actions.js'
import { messages } from './asset-grid.lang.js'
import { type AssetGridRow, gridRowId, isUploadRow, itemLabel } from './rows.js'
import { initialSkeletonRows, loadMoreSkeletonRows } from './skeleton-rows.js'
import { galleryFromSortingState, sortingStateFromGallery } from './sorting.js'
import styles from './styles.module.css'
import * as UploadCells from './upload-cells.js'

const ESTIMATE_ROW_SIZE = 56

const manualSortAccessor = (row: AssetGridRow) => row

function ThumbnailCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.ThumbnailCell row={row.original} />
  ) : (
    <AssetCells.ThumbnailCell item={row.original} />
  )
}

function NameCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.NameCell row={row.original} />
  ) : (
    <AssetCells.NameCell item={row.original} />
  )
}

function TypeCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.TypeCell row={row.original} />
  ) : (
    <AssetCells.TypeCell item={row.original} />
  )
}

function SizeCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.SizeCell row={row.original} />
  ) : (
    <AssetCells.SizeCell item={row.original} />
  )
}

function CreatedCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.StatusCell row={row.original} />
  ) : (
    <AssetCells.CreatedCell item={row.original} />
  )
}

function ActionsCell({ row }: CellContext<AssetGridRow, unknown>) {
  return isUploadRow(row.original) ? (
    <UploadCells.ActionsCell row={row.original} />
  ) : (
    <AssetCells.ActionsCell item={row.original} />
  )
}

export interface AssetGridProps {
  /** Loaded asset rows; append fetched pages, the grid windows them. */
  items: AssetGalleryItemData[]
  /** Server-side total for the current query; sizes the loading skeletons. Null while unknown. */
  totalCount?: number | null
  /** Counts the rows as search results instead of assets. */
  searching?: boolean
  /** In-flight uploads appended after the asset rows. */
  uploadRows?: GalleryUploadRow[]
  /** Whether the initial page is loading. */
  loading: boolean
  /** Whether a follow-up page fetch is in flight. */
  loadingMore: boolean
  /** Whether more rows can be fetched. */
  hasNextPage: boolean
  /** Called near the end of the list to fetch the next page. */
  onLoadMore: () => void
  /** Controlled server-side sort state reflected in the column headers. */
  sort: AssetGallerySortState
  /** Called with the next sort state on header clicks; the consumer re-queries. */
  onSortChange: (sort: AssetGallerySortState) => void
  /** Shows an edit action per row. */
  onEdit?: (item: AssetGalleryItemData) => void
  /** Shows a delete action per row. */
  onDelete?: (item: AssetGalleryItemData) => void
  /** Shows a "Show usage" action per row. */
  onShowUsage?: (item: AssetGalleryItemData) => void
  /** Shows a cancel action on queued and uploading rows. */
  onCancelUpload?: (row: GalleryUploadRow) => void
  /** Shows a retry action on retryable failed upload rows. */
  onRetryUpload?: (row: GalleryUploadRow) => void
  /** Called when a row is clicked, e.g. to open the asset or pick it. */
  onActivate?: (item: AssetGalleryItemData) => void
  /** Picker selection wiring. In multi mode a checkbox column is added; non-selectable rows are disabled. */
  selection?: AssetGridSelection
  /** Hides row actions and disables row dragging. */
  readOnly?: boolean
  /** Content shown when there are no rows and nothing is loading. */
  emptyState?: ReactNode
  /** Accessible label for the grid. */
  'aria-label': string
}

/**
 * Server-sorted asset table for the gallery: thumbnail, name, type, size and
 * created columns with header-click sorting, endless scrolling, row actions,
 * drag & drop of rows onto the folder tree, and in-flight upload rows with
 * progress and status appended after the assets.
 */
export function AssetGrid({
  items,
  totalCount,
  searching = false,
  uploadRows,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  sort,
  onSortChange,
  onEdit,
  onDelete,
  onShowUsage,
  onCancelUpload,
  onRetryUpload,
  onActivate,
  selection,
  readOnly = false,
  emptyState,
  'aria-label': ariaLabel,
}: AssetGridProps) {
  const intl = useIntl()

  const showActions =
    !readOnly &&
    Boolean(onEdit || onDelete || onShowUsage || uploadRows?.length)

  const data = useMemo<AssetGridRow[]>(
    () => (uploadRows?.length ? [...items, ...uploadRows] : items),
    [items, uploadRows],
  )

  const columns = useMemo(
    () =>
      createDataGridColumns<AssetGridRow>([
        {
          id: 'thumbnail',
          header: '',
          enableSorting: false,
          enableResizing: false,
          size: 72,
          cell: ThumbnailCell,
        },
        {
          id: 'name',
          accessorFn: manualSortAccessor,
          sortDescFirst: false,
          header: intl.formatMessage(messages.colName),
          minSize: 180,
          cell: NameCell,
        },
        {
          id: 'fileType',
          accessorFn: manualSortAccessor,
          sortDescFirst: false,
          header: intl.formatMessage(messages.colType),
          size: 110,
          cell: TypeCell,
        },
        {
          id: 'size',
          accessorFn: manualSortAccessor,
          sortDescFirst: true,
          header: intl.formatMessage(messages.colSize),
          size: 100,
          cell: SizeCell,
        },
        {
          id: 'createdAt',
          accessorFn: manualSortAccessor,
          sortDescFirst: true,
          header: intl.formatMessage(messages.colCreated),
          size: 110,
          cell: CreatedCell,
        },
        ...(showActions ? [createCustomActionsColumn(ActionsCell)] : []),
      ]),
    [intl, showActions],
  )

  const sorting = useMemo(() => sortingStateFromGallery(sort), [sort])

  const handleSortingChange = useCallback(
    (next: SortingState) => onSortChange(galleryFromSortingState(next)),
    [onSortChange],
  )

  const setLabelDragImage = useLabelDragImage()

  const handleDragStart = useCallback(
    (item: AssetGalleryItemData, event: DragEvent<HTMLTableRowElement>) => {
      event.dataTransfer.setData(DRAG_TYPE_ASSET_MOVE, item.rowId)
      event.dataTransfer.setData('text/plain', item.rowId)
      event.dataTransfer.effectAllowed = 'move'
      setLabelDragImage(event.dataTransfer, itemLabel(item))
    },
    [setLabelDragImage],
  )

  const getRowProps = useCallback(
    (row: AssetGridRow) => {
      if (isUploadRow(row)) return
      const rowProps: HTMLAttributes<HTMLTableRowElement> = {}
      if (selection?.isSelectable && !selection.isSelectable(row)) {
        rowProps.className = styles['disabledRow']
        rowProps['aria-disabled'] = true
        return rowProps
      }
      if (onActivate) {
        rowProps.onClick = () => onActivate(row)
        rowProps.className = styles['activatableRow']
      }
      if (!readOnly) {
        rowProps.draggable = true
        rowProps.onDragStart = (event) => handleDragStart(row, event)
      }
      return rowProps
    },
    [onActivate, readOnly, handleDragStart, selection],
  )

  const selectionProps = useMemo(
    () =>
      selection?.mode === 'multi'
        ? {
            enableRowSelection: (row: Row<AssetGridRow>) =>
              !isUploadRow(row.original) &&
              (selection.isSelectable?.(row.original) ?? true),
            enableSelectAll: selection.selectAll ?? true,
            enableMultiRowSelection: true,
            rowSelection: selection.rowSelection,
            onRowSelectionChange: selection.onRowSelectionChange,
          }
        : undefined,
    [selection],
  )

  const actions = useMemo<AssetGridActions>(
    () =>
      readOnly
        ? {}
        : { onEdit, onDelete, onShowUsage, onCancelUpload, onRetryUpload },
    [readOnly, onEdit, onDelete, onShowUsage, onCancelUpload, onRetryUpload],
  )

  const count = useDataGridCount(
    searching ? messages.searchResultCount : messages.assetCount,
    totalCount,
    items.length,
  )

  return (
    <AssetGridActionsContext value={actions}>
      <DataGrid.Root<AssetGridRow>
        aria-label={ariaLabel}
        columns={columns}
        data={data}
        getRowId={gridRowId}
        {...selectionProps}
        fluidColumnId="name"
        manualSorting
        sorting={sorting}
        onSortingChange={handleSortingChange}
        isLoading={loading}
        isLoadingMore={loadingMore}
        hasNextPage={hasNextPage}
        onLoadMore={onLoadMore}
        estimateRowSize={ESTIMATE_ROW_SIZE}
        skeletonRows={initialSkeletonRows(totalCount ?? null)}
        loadingMoreSkeletonRows={loadMoreSkeletonRows(
          totalCount ?? null,
          items.length,
        )}
        emptyState={emptyState ?? intl.formatMessage(messages.empty)}
        getRowProps={getRowProps}
        count={count}
      />
    </AssetGridActionsContext>
  )
}
