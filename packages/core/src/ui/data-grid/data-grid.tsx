'use client'

import { type HTMLAttributes, type ReactNode, memo } from 'react'

import { cx } from 'cva'

import { Menu } from '#ui/menu'
import { scrollFade } from '#ui/shared/scroll-fade.js'
import { SharedTooltip } from '#ui/tooltip'

import type { DataGridColumn } from './data-grid-columns.js'
import type { RowReorder } from './sortable-rows.js'
import type {
  ColumnSizingState,
  ExpandedState,
  RowData,
  RowSelectionState,
  SortingState,
  TableOptions,
} from './table-features.js'

import { DataGridBody } from './data-grid-body.js'
import { type DataGridCount, DataGridFooter } from './data-grid-footer.js'
import { DataGridHeader } from './data-grid-header.js'
import { DataGridStates } from './data-grid-states.js'
import styles from './styles.module.css'
import { useDataGrid } from './use-data-grid.js'

const LOADING_MORE_SKELETON_ROWS = 3

export interface DataGridProps<TData extends RowData> {
  /** Column definitions. Use `createDataGridColumns<TData>([...])` for inference. */
  columns: Array<DataGridColumn<TData>>
  /** Rows to render. For infinite scroll, append fetched pages to this array; the grid windows them. */
  data: Array<TData>
  /** Returns a stable string id for a row. Strongly recommended; without it rows are keyed by array index and selection smears as pages append. */
  getRowId?: TableOptions<TData>['getRowId']
  /** Enables row selection and auto-prepends a checkbox column with a select-all header. Pass a predicate to disable selection per row. Off by default. */
  enableRowSelection?: TableOptions<TData>['enableRowSelection']
  /** Whether the selection column shows a select-all header checkbox. On by default; pass false when the selectable count is capped and select-all would mislead. */
  enableSelectAll?: boolean
  /** Controlled selection map keyed by `getRowId`. When provided, selection is controlled. Include only selected rows (value `true`) and omit deselected ones; passing `{ id: false }` entries breaks the select-all header's indeterminate state. */
  rowSelection?: RowSelectionState
  /** Initial selection for uncontrolled usage. Ignored when `rowSelection` is set. */
  defaultRowSelection?: RowSelectionState
  /** Called with the next resolved selection map whenever selection changes. Never receives an updater function. */
  onRowSelectionChange?: (selection: RowSelectionState) => void
  /** Whether more than one row may be selected at once. Defaults to true; pass false for single-select (picker) mode. */
  enableMultiRowSelection?: TableOptions<TData>['enableMultiRowSelection']
  /** Enables sortable column headers. On by default; individual columns opt out with `enableSorting: false`. */
  enableSorting?: boolean
  /** Controlled sorting state. When provided, sorting is controlled. */
  sorting?: SortingState
  /** Initial sorting for uncontrolled usage. Ignored when `sorting` is set. */
  defaultSorting?: SortingState
  /** Called with the next resolved sorting state whenever it changes. Never receives an updater function. */
  onSortingChange?: (sorting: SortingState) => void
  /** Skip client-side sorting and only emit `onSortingChange`. Recommended with infinite scroll so sorting is not limited to already-loaded rows; the consumer refetches in the new order. */
  manualSorting?: boolean
  /** Returns the child rows for a row, enabling hierarchical (tree) data. Registers the expanded row model, and `<ExpandToggle>` can be dropped into a cell. `getRowId` must return ids globally unique across the whole tree: expansion, selection, and virtual keys are all keyed by row id. */
  getSubRows?: TableOptions<TData>['getSubRows']
  /** Enables expand/collapse. Defaults to true when `getSubRows` is set; pass false to render the hierarchy collapsed and non-interactive. */
  enableExpanding?: TableOptions<TData>['enableExpanding']
  /** Whether selecting a parent cascades to its children and reflects an indeterminate state for partial selections. Defaults to true. */
  enableSubRowSelection?: TableOptions<TData>['enableSubRowSelection']
  /** Controlled expansion. A map keyed by `getRowId`, or `true` for all-expanded. When provided, expansion is controlled. */
  expanded?: ExpandedState
  /** Initial expansion for uncontrolled usage. Ignored when `expanded` is set. */
  defaultExpanded?: ExpandedState
  /** Called with the next resolved expansion state whenever it changes. Never receives an updater function. */
  onExpandedChange?: (expanded: ExpandedState) => void
  /** Allows columns to be resized by dragging their right edge. On by default. */
  enableColumnResizing?: boolean
  /** Controlled column widths keyed by column id. When provided, sizing is controlled. */
  columnSizing?: ColumnSizingState
  /** Initial column widths for uncontrolled usage. Ignored when `columnSizing` is set. */
  defaultColumnSizing?: ColumnSizingState
  /** Called with the next resolved widths after a drag, keyboard step or auto-fit. */
  onColumnSizingChange?: (sizing: ColumnSizingState) => void
  /** Column that absorbs the remaining width, never narrower than its `minSize`. Replaces the trailing filler track until the column is resized or auto-fitted, which fixes its width. */
  fluidColumnId?: string
  /** Called when the user scrolls within `loadMoreThreshold` rows of the end, while `hasNextPage` is true and `isLoadingMore` is false. Should be referentially stable. */
  onLoadMore?: () => void
  /** Whether more rows can be loaded. The grid stops firing `onLoadMore` when false. */
  hasNextPage?: boolean
  /** Whether a page fetch is in flight. The grid suppresses `onLoadMore` while true; the consumer owns flipping this flag. */
  isLoadingMore?: boolean
  /** How many rows from the end trigger `onLoadMore`. Defaults to 8. */
  loadMoreThreshold?: number
  /** Number of off-screen rows rendered above and below the viewport. Defaults to 10. */
  overscan?: number
  /** Fixed row height in pixels. Defaults to 40. */
  estimateRowSize?: number
  /** Keeps the header row pinned to the top of the scroll container. Defaults to true. */
  stickyHeader?: boolean
  /** Whether the initial load is in progress. When true with empty `data`, the loading state renders instead of `emptyState`. */
  isLoading?: boolean
  /** Content shown when `data` is empty and `isLoading` is false. */
  emptyState?: ReactNode
  /** Content shown during the initial load when `data` is empty. Defaults to skeleton rows. */
  loadingState?: ReactNode
  /** Number of skeleton rows rendered during the initial load. Defaults to 6. */
  skeletonRows?: number
  /** Content rendered after the last row while `isLoadingMore` is true. Defaults to a few skeleton rows. */
  loadingMoreState?: ReactNode
  /** Number of skeleton rows appended while `isLoadingMore` is true. Defaults to 3. */
  loadingMoreSkeletonRows?: number
  /** Extra attributes merged onto a row's `<tr>`, e.g. `draggable` + `onDragStart` to make rows drag sources. Positioning styles and row classes always win over returned values. */
  getRowProps?: (row: TData) => HTMLAttributes<HTMLTableRowElement> | undefined
  /** Adds a drag handle column; a dropped row reports its new neighbors. */
  onRowReorder?: (move: RowReorder<TData>) => void
  /** Disables the drag handle column; sorting by a column does as well. */
  rowReorderDisabled?: boolean
  /** Shows a footer that counts the rows, e.g. "50 of 120 users" while more pages remain. */
  count?: DataGridCount
  /** Rendered over rows and footer, clipped to the grid's frame. */
  overlay?: ReactNode
  /** Right-aligned footer content, e.g. a copy or export action. */
  footerActions?: ReactNode
  /** Adds a refresh button at the end of the footer. */
  onRefresh?: () => void
  /** Spins the refresh button while shown rows reload in the background. */
  isRefreshing?: boolean
  /** Grows to fill the remaining height of a flex column. */
  fill?: boolean
  /** Accessible label for the grid. */
  'aria-label'?: string
  /** Additional class name on the framed grid, e.g. to set its height. */
  className?: string
}

export type DataGridRefresh = Pick<
  DataGridProps<RowData>,
  'isRefreshing' | 'onRefresh'
>

const BLOCK_END_FADE = cx(
  scrollFade({ edge: 'blockEnd' }),
  styles['blockFadeEnd'],
)

function DataGridOverlay({ children }: { children: ReactNode }) {
  if (!children) return null
  return <div className={styles['overlay']}>{children}</div>
}

function DataGridTable<TData extends RowData>({
  grid,
  stickyHeader = true,
  ...props
}: DataGridProps<TData> & {
  grid: Omit<ReturnType<typeof useDataGrid<TData>>, 'handleScrollRef'>
}) {
  return (
    <>
      {stickyHeader ? null : (
        <div aria-hidden className={scrollFade({ edge: 'blockStart' })} />
      )}
      <table
        className={styles['table']}
        style={grid.columnSizeVars}
        aria-label={props['aria-label']}
        aria-rowcount={grid.rows.length}
        aria-busy={props.isLoading || props.isLoadingMore || undefined}
      >
        <DataGridHeader
          headerGroups={grid.table.getHeaderGroups()}
          gridTemplate={grid.gridTemplate}
          sticky={stickyHeader}
          enableColumnResizing={grid.enableColumnResizing}
        />
        {grid.rows.length > 0 && (
          <DataGridBody
            rows={grid.rows}
            virtualItems={grid.rowVirtualizer.getVirtualItems()}
            totalSize={grid.rowVirtualizer.getTotalSize()}
            gridTemplate={grid.gridTemplate}
            rowHeight={grid.estimateRowSize}
            isResizing={grid.isResizing}
            rowRevision={grid.rowRevision}
            getRowProps={props.getRowProps}
            onRowReorder={props.onRowReorder}
            rowReorderDisabled={grid.rowReorderDisabled}
          />
        )}
      </table>
    </>
  )
}

function DataGridImpl<TData extends RowData>(props: DataGridProps<TData>) {
  const {
    isLoadingMore = false,
    loadingMoreSkeletonRows = LOADING_MORE_SKELETON_ROWS,
  } = props
  const { handleScrollRef, ...grid } = useDataGrid(props)
  const phase =
    grid.rows.length > 0 ? 'rows' : props.isLoading ? 'loading' : 'empty'

  return (
    <SharedTooltip>
      <Menu.SharedMenu>
        <div
          className={cx(
            styles['frame'],
            props.fill && styles['fill'],
            props.className,
          )}
        >
          <div ref={handleScrollRef} className={styles['scroller']}>
            <DataGridTable {...props} grid={grid} />
            <DataGridStates
              phase={phase}
              isLoadingMore={isLoadingMore}
              rowHeight={grid.estimateRowSize}
              width={grid.table.getTotalSize()}
              columnIds={grid.leafColumnIds}
              gridTemplate={grid.gridTemplate}
              columnSizeVars={grid.columnSizeVars}
              loadingState={props.loadingState}
              skeletonRows={props.skeletonRows}
              emptyState={props.emptyState}
              loadingMoreState={props.loadingMoreState}
              loadingMoreSkeletonRows={loadingMoreSkeletonRows}
            />
            <div aria-hidden className={BLOCK_END_FADE} />
          </div>
          <DataGridFooter
            count={props.count}
            rowCount={grid.rows.length}
            actions={props.footerActions}
            onRefresh={props.onRefresh}
            isRefreshing={props.isRefreshing}
          />
          <DataGridOverlay>{props.overlay}</DataGridOverlay>
        </div>
      </Menu.SharedMenu>
    </SharedTooltip>
  )
}

export const DataGrid = memo(DataGridImpl) as typeof DataGridImpl
