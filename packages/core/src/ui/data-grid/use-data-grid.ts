'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  type ColumnSizingState,
  type ExpandedState,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
  type Table,
  getCoreRowModel,
  getExpandedRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'

import type { DataGridProps } from './data-grid.js'

import { getColumnSizeVars } from './column-size-vars.js'
import { syncParentSelection } from './parent-selection.js'
import { SELECT_COLUMN_ID, createSelectColumn } from './select-column.js'
import { useInfiniteScroll } from './use-infinite-scroll.js'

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

export function useDataGrid<TData>(props: DataGridProps<TData>) {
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
    fluidColumnId,
    onLoadMore,
    hasNextPage = false,
    isLoadingMore = false,
    loadMoreThreshold = 8,
    overscan = 10,
    estimateRowSize = 40,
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
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({})

  const hasSelectColumn = columns.some(
    (column) => column.id === SELECT_COLUMN_ID,
  )
  const resolvedColumns = useMemo(() => {
    if (!enableRowSelection || hasSelectColumn) return columns
    return [createSelectColumn<TData>(enableSelectAll), ...columns]
  }, [columns, enableRowSelection, hasSelectColumn, enableSelectAll])

  const table = useReactTable<TData>({
    data,
    columns: resolvedColumns,
    state: {
      rowSelection: selectionState,
      sorting: sortingState,
      expanded: expandedState,
      columnSizing,
    },
    getRowId,
    enableRowSelection,
    enableMultiRowSelection,
    enableSubRowSelection,
    enableSorting,
    manualSorting,
    enableExpanding,
    enableColumnResizing,
    columnResizeMode: 'onChange',
    getSubRows,
    onRowSelectionChange: handleSelectionChange,
    onSortingChange: handleSortingChange,
    onExpandedChange: handleExpandedChange,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel:
      enableSorting && !manualSorting ? getSortedRowModel() : undefined,
    getExpandedRowModel: getSubRows ? getExpandedRowModel() : undefined,
  })

  useEffect(() => {
    tableRef.current = table
  }, [table])

  const rows = table.getRowModel().rows

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateRowSize,
    overscan,
    getItemKey: (index) => rows[index]?.id ?? index,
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

  const leafColumns = table.getVisibleLeafColumns()
  const hasFluidColumn = leafColumns.some(
    (column) => column.id === fluidColumnId,
  )
  const gridTemplate = `${leafColumns
    .map((column) =>
      column.id === fluidColumnId
        ? 'minmax(0, 1fr)'
        : `var(--col-${column.id}-size)`,
    )
    .join(' ')}${hasFluidColumn ? '' : ' minmax(0, 1fr)'}`

  return {
    table,
    rows,
    rowVirtualizer,
    columnSizeVars: getColumnSizeVars(table),
    gridTemplate,
    leafColumnIds: leafColumns.map((column) => column.id),
    handleScrollRef,
    estimateRowSize,
    enableColumnResizing,
  }
}
