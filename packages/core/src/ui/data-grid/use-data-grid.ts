'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { useTable } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'

import type { DataGridProps } from './data-grid.js'
import type {
  ColumnSizingState,
  ExpandedState,
  OnChangeFn,
  Row,
  RowData,
  RowSelectionState,
  SortingState,
  Table,
} from './table-features.js'

import { ACTIONS_COLUMN_ID } from './actions-column.js'
import { columnVar, getColumnSizeVars } from './column-size-vars.js'
import { DefaultCell } from './default-cell.js'
import { syncParentSelection } from './parent-selection.js'
import { REORDER_COLUMN_ID, createReorderColumn } from './reorder-column.js'
import { SELECT_COLUMN_ID, createSelectColumn } from './select-column.js'
import { dataGridFeatures } from './table-features.js'
import { useInfiniteScroll } from './use-infinite-scroll.js'

const DEFAULT_COLUMN = { cell: DefaultCell }
const INITIAL_STATE = {
  columnPinning: {
    start: [REORDER_COLUMN_ID, SELECT_COLUMN_ID],
    end: [ACTIONS_COLUMN_ID],
  },
}

function useControllableTableState<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange: ((value: T) => void) | undefined,
  normalize?: (next: T) => T,
): [T, OnChangeFn<T>] {
  const [internal, setInternal] = useState<T>(defaultValue)
  const value = controlled ?? internal
  const isControlled = controlled !== undefined
  const handleChange = useCallback<OnChangeFn<T>>(
    (updater) => {
      const resolved =
        typeof updater === 'function'
          ? (updater as (old: T) => T)(value)
          : updater
      const next = normalize ? normalize(resolved) : resolved
      if (!isControlled) setInternal(next)
      onChange?.(next)
    },
    [value, isControlled, onChange, normalize],
  )
  return [value, handleChange]
}

function useTableState<TData extends RowData>(
  props: DataGridProps<TData>,
  tableRef: RefObject<Table<TData> | null>,
) {
  const normalizeSelection = useCallback(
    (next: RowSelectionState) => {
      const copy = { ...next }
      const table = tableRef.current
      if (table) syncParentSelection(table.getCoreRowModel().rows, copy)
      return copy
    },
    [tableRef],
  )
  const [rowSelection, onRowSelectionChange] =
    useControllableTableState<RowSelectionState>(
      props.rowSelection,
      props.defaultRowSelection ?? {},
      props.onRowSelectionChange,
      normalizeSelection,
    )
  const [sorting, onSortingChange] = useControllableTableState<SortingState>(
    props.sorting,
    props.defaultSorting ?? [],
    props.onSortingChange,
  )
  const [expanded, onExpandedChange] = useControllableTableState<ExpandedState>(
    props.expanded,
    props.defaultExpanded ?? {},
    props.onExpandedChange,
  )
  const [columnSizing, onColumnSizingChange] =
    useControllableTableState<ColumnSizingState>(
      props.columnSizing,
      props.defaultColumnSizing ?? {},
      props.onColumnSizingChange,
    )
  return {
    state: { rowSelection, sorting, expanded, columnSizing },
    handlers: {
      onRowSelectionChange,
      onSortingChange,
      onExpandedChange,
      onColumnSizingChange,
    },
  }
}

function useResolvedColumns<TData extends RowData>({
  columns,
  onRowReorder,
  enableRowSelection,
  enableSelectAll = true,
}: DataGridProps<TData>) {
  const reorderable = Boolean(onRowReorder)
  return useMemo(() => {
    const has = (id: string) => columns.some((column) => column.id === id)
    return [
      ...(reorderable && !has(REORDER_COLUMN_ID)
        ? [createReorderColumn<TData>()]
        : []),
      ...(enableRowSelection && !has(SELECT_COLUMN_ID)
        ? [createSelectColumn<TData>(enableSelectAll)]
        : []),
      ...columns,
    ]
  }, [columns, reorderable, enableRowSelection, enableSelectAll])
}

/** Drops selected ids whose rows left the data, e.g. after a delete. */
function usePruneSelection<TData extends RowData>(
  table: Table<TData>,
  data: readonly TData[],
  rowSelection: RowSelectionState,
  onRowSelectionChange: OnChangeFn<RowSelectionState>,
) {
  useEffect(() => {
    const selected = Object.keys(rowSelection)
    if (selected.length === 0) return
    const present = new Set(
      table.getCoreRowModel().flatRows.map((row) => row.id),
    )
    if (selected.every((id) => present.has(id))) return
    // oxlint-disable-next-line react-doctor/no-pass-data-to-parent -- a controlled selection must drop rows the data no longer has
    onRowSelectionChange(
      Object.fromEntries(
        Object.entries(rowSelection).filter(([id]) => present.has(id)),
      ),
    )
  }, [table, data, rowSelection, onRowSelectionChange])
}

function useDataGridTable<TData extends RowData>(props: DataGridProps<TData>) {
  const {
    data,
    getRowId,
    enableRowSelection = false,
    enableMultiRowSelection,
    enableSorting = true,
    manualSorting = false,
    getSubRows,
    enableExpanding,
    enableSubRowSelection,
    enableColumnResizing = true,
  } = props
  const tableRef = useRef<Table<TData> | null>(null)
  const { state, handlers } = useTableState(props, tableRef)
  const columns = useResolvedColumns(props)

  const table = useTable({
    features: dataGridFeatures,
    data,
    columns,
    defaultColumn: DEFAULT_COLUMN,
    initialState: INITIAL_STATE,
    state,
    getRowId,
    enableRowSelection,
    enableMultiRowSelection,
    enableSubRowSelection,
    enableSorting,
    manualSorting,
    enableExpanding,
    autoResetExpanded: false,
    enableColumnResizing,
    columnResizeMode: 'onChange',
    getSubRows,
    ...handlers,
  })

  useEffect(() => {
    tableRef.current = table
  }, [table])
  usePruneSelection(
    table,
    data,
    state.rowSelection,
    handlers.onRowSelectionChange,
  )

  return { table, state, enableColumnResizing }
}

function useRowVirtualizer<TData extends RowData>(
  {
    onLoadMore,
    hasNextPage = false,
    isLoadingMore = false,
    loadMoreThreshold = 8,
    overscan = 10,
    estimateRowSize = 40,
  }: DataGridProps<TData>,
  rows: Array<Row<TData>>,
) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const getItemKey = useCallback(
    (index: number) => rows[index]?.id ?? index,
    [rows],
  )

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateRowSize,
    overscan,
    getItemKey,
  })

  useInfiniteScroll({
    rowVirtualizer,
    rowCount: rows.length,
    hasNextPage,
    isLoadingMore,
    onLoadMore,
    threshold: loadMoreThreshold,
  })

  const handleScrollRef = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRef.current = element
      if (element) rowVirtualizer.measure()
    },
    [rowVirtualizer],
  )

  return { rowVirtualizer, handleScrollRef, estimateRowSize }
}

export function useDataGrid<TData extends RowData>(
  props: DataGridProps<TData>,
) {
  const { table, state, enableColumnResizing } = useDataGridTable(props)
  const rows = table.getRowModel().rows
  const { rowVirtualizer, handleScrollRef, estimateRowSize } =
    useRowVirtualizer(props, rows)
  const leafColumnIds = table.getLeafHeaders().map(({ column }) => column.id)
  const columnTracks = leafColumnIds
    .map((id) => `var(${columnVar(id, 'size')})`)
    .join(' ')

  return {
    table,
    rows,
    rowVirtualizer,
    columnSizeVars: getColumnSizeVars(
      table,
      state.columnSizing,
      props.fluidColumnId,
    ),
    // Zero-width tracks at both ends carry the edge fades.
    gridTemplate: `0px ${columnTracks} var(--filler-size) 0px`,
    leafColumnIds,
    handleScrollRef,
    estimateRowSize,
    enableColumnResizing,
    isResizing: table.state.columnResizing.isResizingColumn !== false,
    rowReorderDisabled:
      Boolean(props.rowReorderDisabled) || state.sorting.length > 0,
  }
}
