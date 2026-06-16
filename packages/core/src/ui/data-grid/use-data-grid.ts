'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import {
  type ColumnSizingState,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'

import type { DataGridProps } from './data-grid.js'

import { getColumnSizeVars } from './column-size-vars.js'
import { SELECT_COLUMN_ID, createSelectColumn } from './select-column.js'
import { useInfiniteScroll } from './use-infinite-scroll.js'

function useControllableTableState<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange: ((value: T) => void) | undefined,
): [T, OnChangeFn<T>] {
  const [internal, setInternal] = useState<T>(defaultValue)
  const value = controlled ?? internal
  const valueRef = useRef(value)
  valueRef.current = value
  const isControlled = controlled !== undefined
  const handleChange = useCallback<OnChangeFn<T>>(
    (updater) => {
      const next =
        typeof updater === 'function'
          ? (updater as (old: T) => T)(valueRef.current)
          : updater
      if (!isControlled) setInternal(next)
      onChange?.(next)
    },
    [isControlled, onChange],
  )
  return [value, handleChange]
}

export function useDataGrid<TData>(props: DataGridProps<TData>) {
  const {
    columns,
    data,
    getRowId,
    enableRowSelection = false,
    rowSelection,
    defaultRowSelection,
    onRowSelectionChange,
    enableSorting = true,
    sorting,
    defaultSorting,
    onSortingChange,
    manualSorting = false,
    enableColumnResizing = true,
    onLoadMore,
    hasNextPage = false,
    isLoadingMore = false,
    loadMoreThreshold = 8,
    overscan = 10,
    estimateRowSize = 40,
  } = props

  const scrollRef = useRef<HTMLDivElement | null>(null)

  const [selectionState, handleSelectionChange] =
    useControllableTableState<RowSelectionState>(
      rowSelection,
      defaultRowSelection ?? {},
      onRowSelectionChange,
    )
  const [sortingState, handleSortingChange] =
    useControllableTableState<SortingState>(
      sorting,
      defaultSorting ?? [],
      onSortingChange,
    )
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({})

  const hasSelectColumn = columns.some(
    (column) => column.id === SELECT_COLUMN_ID,
  )
  const resolvedColumns = useMemo(() => {
    if (!enableRowSelection || hasSelectColumn) return columns
    return [createSelectColumn<TData>(), ...columns]
  }, [columns, enableRowSelection, hasSelectColumn])

  const table = useReactTable<TData>({
    data,
    columns: resolvedColumns,
    state: {
      rowSelection: selectionState,
      sorting: sortingState,
      columnSizing,
    },
    getRowId,
    enableRowSelection,
    enableSorting,
    manualSorting,
    enableColumnResizing,
    columnResizeMode: 'onChange',
    onRowSelectionChange: handleSelectionChange,
    onSortingChange: handleSortingChange,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel:
      enableSorting && !manualSorting ? getSortedRowModel() : undefined,
  })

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

  const gridTemplate = `${table
    .getVisibleLeafColumns()
    .map((column) => `var(--col-${column.id}-size)`)
    .join(' ')} minmax(0, 1fr)`

  return {
    table,
    rows,
    rowVirtualizer,
    columnSizeVars: getColumnSizeVars(table),
    gridTemplate,
    handleScrollRef,
    estimateRowSize,
    enableColumnResizing,
  }
}
