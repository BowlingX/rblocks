import {
  type Cell as TanstackCell,
  type CellContext as TanstackCellContext,
  type Column as TanstackColumn,
  type ColumnDef as TanstackColumnDef,
  type Header as TanstackHeader,
  type HeaderContext as TanstackHeaderContext,
  type HeaderGroup as TanstackHeaderGroup,
  type Row as TanstackRow,
  type RowData,
  type Table as TanstackTable,
  type TableOptions as TanstackTableOptions,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table'

export const dataGridFeatures = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  rowExpandingFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
})

export type DataGridFeatures = typeof dataGridFeatures

export type ColumnDef<
  TData extends RowData,
  TValue = unknown,
> = TanstackColumnDef<DataGridFeatures, TData, TValue>
export type CellContext<
  TData extends RowData,
  TValue = unknown,
> = TanstackCellContext<DataGridFeatures, TData, TValue>
export type HeaderContext<
  TData extends RowData,
  TValue = unknown,
> = TanstackHeaderContext<DataGridFeatures, TData, TValue>
export type Row<TData extends RowData> = TanstackRow<DataGridFeatures, TData>
export type Column<TData extends RowData, TValue = unknown> = TanstackColumn<
  DataGridFeatures,
  TData,
  TValue
>
export type Table<TData extends RowData> = TanstackTable<
  DataGridFeatures,
  TData
>
export type Cell<TData extends RowData, TValue = unknown> = TanstackCell<
  DataGridFeatures,
  TData,
  TValue
>
export type Header<TData extends RowData, TValue = unknown> = TanstackHeader<
  DataGridFeatures,
  TData,
  TValue
>
export type HeaderGroup<TData extends RowData> = TanstackHeaderGroup<
  DataGridFeatures,
  TData
>
export type TableOptions<TData extends RowData> = TanstackTableOptions<
  DataGridFeatures,
  TData
>

export type {
  ColumnSizingState,
  ExpandedState,
  OnChangeFn,
  RowData,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table'
