'use client'

import {
  type ComponentType,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
  useCallback,
  useMemo,
} from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'
import type { DataGridRefresh, Row } from '#ui/data-grid'

import {
  type CellContext,
  DataGrid,
  type SortingState,
  createCustomActionsColumn,
  createDataGridColumns,
  useDataGridCount,
} from '#ui/data-grid'
import { DRAG_TYPE_ASSET_MOVE, useLabelDragImage } from '#ui/dnd-constants'
import { VisuallyHidden } from '#ui/visually-hidden'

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

function uploadAware(
  UploadCell: ComponentType<{ row: GalleryUploadRow }>,
  AssetCell: ComponentType<{ item: AssetGalleryItemData }>,
) {
  return function Cell({ row }: CellContext<AssetGridRow, unknown>) {
    return isUploadRow(row.original) ? (
      <UploadCell row={row.original} />
    ) : (
      <AssetCell item={row.original} />
    )
  }
}

const ThumbnailCell = uploadAware(
  UploadCells.ThumbnailCell,
  AssetCells.ThumbnailCell,
)
const NameCell = uploadAware(UploadCells.NameCell, AssetCells.NameCell)
const TypeCell = uploadAware(UploadCells.TypeCell, AssetCells.TypeCell)
const SizeCell = uploadAware(UploadCells.SizeCell, AssetCells.SizeCell)
const CreatedCell = uploadAware(UploadCells.StatusCell, AssetCells.CreatedCell)
const ActionsCell = uploadAware(UploadCells.ActionsCell, AssetCells.ActionsCell)

function PreviewColumnLabel() {
  const intl = useIntl()
  return (
    <VisuallyHidden>{intl.formatMessage(messages.colPreview)}</VisuallyHidden>
  )
}

function buildColumns(intl: IntlShape, showActions: boolean) {
  return createDataGridColumns<AssetGridRow>([
    {
      id: 'thumbnail',
      header: PreviewColumnLabel,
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
  ])
}

function toMultiSelectionProps(selection: AssetGridSelection | undefined) {
  if (selection?.mode !== 'multi') return
  return {
    enableRowSelection: (row: Row<AssetGridRow>) =>
      !isUploadRow(row.original) &&
      (selection.isSelectable?.(row.original) ?? true),
    enableSelectAll: selection.selectAll ?? true,
    enableMultiRowSelection: true,
    rowSelection: selection.rowSelection,
    onRowSelectionChange: selection.onRowSelectionChange,
  }
}

interface RowPropsOptions {
  selection: AssetGridSelection | undefined
  onActivate: ((item: AssetGalleryItemData) => void) | undefined
  onDragStart:
    | ((
        item: AssetGalleryItemData,
        event: DragEvent<HTMLTableRowElement>,
      ) => void)
    | undefined
}

function rowPropsFor(
  row: AssetGridRow,
  { selection, onActivate, onDragStart }: RowPropsOptions,
): HTMLAttributes<HTMLTableRowElement> | undefined {
  if (isUploadRow(row)) return
  const selectable = selection?.isSelectable?.(row) ?? true
  const props: HTMLAttributes<HTMLTableRowElement> = selectable
    ? {}
    : { className: styles['disabledRow'], 'aria-disabled': true }
  if (selectable && onActivate) {
    props.onClick = () => onActivate(row)
  }
  if (onDragStart) {
    props.draggable = true
    props.onDragStart = (event) => onDragStart(row, event)
  }
  return props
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
  /** Picker selection wiring. In multi mode a checkbox column is added; rows that cannot be selected are dimmed and take no click. */
  selection?: AssetGridSelection
  /** Hides row actions and disables row dragging. */
  readOnly?: boolean
  /** Content shown when there are no rows and nothing is loading. */
  emptyState?: ReactNode
  /** Accessible label for the grid. */
  'aria-label': string
  refresh?: DataGridRefresh
}

function useAssetGridRowBehavior(
  selection: AssetGridSelection | undefined,
  onActivate: ((item: AssetGalleryItemData) => void) | undefined,
  readOnly: boolean,
) {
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

  const getRowProps = useMemo(() => {
    const options: RowPropsOptions = {
      selection,
      onActivate,
      onDragStart: readOnly ? undefined : handleDragStart,
    }
    return (row: AssetGridRow) => rowPropsFor(row, options)
  }, [onActivate, readOnly, handleDragStart, selection])

  const selectionProps = useMemo(
    () => toMultiSelectionProps(selection),
    [selection],
  )
  return { ...selectionProps, getRowProps }
}

type AssetGridListing = Pick<
  AssetGridProps,
  | 'totalCount'
  | 'searching'
  | 'loading'
  | 'loadingMore'
  | 'hasNextPage'
  | 'onLoadMore'
  | 'emptyState'
>

function useAssetGridListing(
  {
    totalCount,
    searching,
    loading,
    loadingMore,
    hasNextPage,
    onLoadMore,
    emptyState,
  }: AssetGridListing,
  loadedCount: number,
) {
  const intl = useIntl()
  const count = useDataGridCount(
    searching ? messages.searchResultCount : messages.assetCount,
    totalCount,
    loadedCount,
  )
  const total = totalCount ?? null
  return {
    isLoading: loading,
    isLoadingMore: loadingMore,
    hasNextPage,
    onLoadMore,
    skeletonRows: initialSkeletonRows(total),
    loadingMoreSkeletonRows: loadMoreSkeletonRows(total, loadedCount),
    emptyState: emptyState ?? intl.formatMessage(messages.empty),
    count,
  }
}

interface AssetDataGridProps extends Omit<
  AssetGridProps,
  keyof AssetGridActions | 'readOnly'
> {
  readOnly: boolean
  showActions: boolean
}

function AssetDataGrid({
  items,
  uploadRows,
  showActions,
  sort,
  onSortChange,
  selection,
  onActivate,
  readOnly,
  'aria-label': ariaLabel,
  refresh,
  ...listing
}: AssetDataGridProps) {
  const intl = useIntl()
  const data = useMemo<AssetGridRow[]>(
    () => (uploadRows?.length ? [...items, ...uploadRows] : items),
    [items, uploadRows],
  )
  const columns = useMemo(
    () => buildColumns(intl, showActions),
    [intl, showActions],
  )
  const sorting = useMemo(() => sortingStateFromGallery(sort), [sort])
  const onSortingChange = useCallback(
    (next: SortingState) => onSortChange(galleryFromSortingState(next)),
    [onSortChange],
  )
  const rowBehavior = useAssetGridRowBehavior(selection, onActivate, readOnly)
  const listingProps = useAssetGridListing(listing, items.length)
  return (
    <DataGrid.Root<AssetGridRow>
      aria-label={ariaLabel}
      columns={columns}
      data={data}
      getRowId={gridRowId}
      fluidColumnId="name"
      manualSorting
      sorting={sorting}
      onSortingChange={onSortingChange}
      {...refresh}
      {...listingProps}
      estimateRowSize={ESTIMATE_ROW_SIZE}
      {...rowBehavior}
    />
  )
}

/**
 * Server-sorted asset table for the gallery: thumbnail, name, type, size and
 * created columns with header-click sorting, endless scrolling, row actions,
 * drag & drop of rows onto the folder tree, and in-flight upload rows with
 * progress and status appended after the assets.
 */
export function AssetGrid({
  readOnly = false,
  onEdit,
  onDelete,
  onShowUsage,
  onCancelUpload,
  onRetryUpload,
  ...gridProps
}: AssetGridProps) {
  const actions = useMemo<AssetGridActions>(
    () =>
      readOnly
        ? {}
        : { onEdit, onDelete, onShowUsage, onCancelUpload, onRetryUpload },
    [readOnly, onEdit, onDelete, onShowUsage, onCancelUpload, onRetryUpload],
  )
  const showActions =
    !readOnly &&
    Boolean(onEdit || onDelete || onShowUsage || gridProps.uploadRows?.length)

  return (
    <AssetGridActionsContext value={actions}>
      <AssetDataGrid
        {...gridProps}
        readOnly={readOnly}
        showActions={showActions}
      />
    </AssetGridActionsContext>
  )
}
