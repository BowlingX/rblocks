'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useTable } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'

import type { DataGridProps } from './data-grid.js'
import type {
  ColumnSizingState,
  ExpandedState,
  OnChangeFn,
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

export function useDataGrid<TData extends RowData>(
  props: DataGridProps<TData>,
) {
  const {
    columns,
    data,
    getRowId,
    enableRowSelection = false,
    enableSelectAll = true,
    enableMultiRowSelection,
    rowSelection,
    defaultRowSelection,
    onRowSelectionChange,
    enableSorting = true,
    sorting,
    defaultSorting,
    onSortingChange,
    manualSorting = false,
    getSubRows,
    enableExpanding,
    enableSubRowSelection,
    expanded,
    defaultExpanded,
    onExpandedChange,
    enableColumnResizing = true,
    columnSizing,
    defaultColumnSizing,
    onColumnSizingChange,
    fluidColumnId,
    onLoadMore,
    hasNextPage = false,
    isLoadingMore = false,
    loadMoreThreshold = 8,
    overscan = 10,
    estimateRowSize = 40,
    onRowReorder,
  } = props

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const tableRef = useRef<Table<TData> | null>(null)

  const normalizeSelection = useCallback((next: RowSelectionState) => {
    const copy = { ...next }
    const table = tableRef.current
    if (table) syncParentSelection(table.getCoreRowModel().rows, copy)
    return copy
  }, [])
  const [selectionState, handleSelectionChange] =
    useControllableTableState<RowSelectionState>(
      rowSelection,
      defaultRowSelection ?? {},
      onRowSelectionChange,
      normalizeSelection,
    )
  const [sortingState, handleSortingChange] =
    useControllableTableState<SortingState>(
      sorting,
      defaultSorting ?? [],
      onSortingChange,
    )
  const [expandedState, handleExpandedChange] =
    useControllableTableState<ExpandedState>(
      expanded,
      defaultExpanded ?? {},
      onExpandedChange,
    )
  const [columnSizingState, handleColumnSizingChange] =
    useControllableTableState<ColumnSizingState>(
      columnSizing,
      defaultColumnSizing ?? {},
      onColumnSizingChange,
    )

  const reorderable = Boolean(onRowReorder)
  const resolvedColumns = useMemo(() => {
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

  const table = useTable({
    features: dataGridFeatures,
    data,
    columns: resolvedColumns,
    defaultColumn: DEFAULT_COLUMN,
    initialState: INITIAL_STATE,
    state: {
      rowSelection: selectionState,
      sorting: sortingState,
      expanded: expandedState,
      columnSizing: columnSizingState,
    },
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
    onRowSelectionChange: handleSelectionChange,
    onSortingChange: handleSortingChange,
    onExpandedChange: handleExpandedChange,
    onColumnSizingChange: handleColumnSizingChange,
  })

  useEffect(() => {
    tableRef.current = table
  }, [table])

  const rows = table.getRowModel().rows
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

  const leafColumnIds = table.getLeafHeaders().map(({ column }) => column.id)
  const columnTracks = leafColumnIds
    .map((id) => `var(${columnVar(id, 'size')})`)
    .join(' ')
  // Zero-width tracks at both ends carry the edge fades.
  const gridTemplate = `0px ${columnTracks} var(--filler-size) 0px`

  return {
    table,
    rows,
    rowVirtualizer,
    columnSizeVars: getColumnSizeVars(table, columnSizingState, fluidColumnId),
    gridTemplate,
    leafColumnIds,
    handleScrollRef,
    estimateRowSize,
    enableColumnResizing,
    isResizing: table.state.columnResizing.isResizingColumn !== false,
    rowReorderDisabled:
      Boolean(props.rowReorderDisabled) || sortingState.length > 0,
  }
}
