'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import { DndContext, type Modifier } from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'

import { useSortableDrag } from '#ui/dnd-constants'
import { useOptionalTheme } from '#ui/theme'

import type { Row, RowData } from './table-features.js'

import { DataGridRow, type DataGridRowProps } from './data-grid-row.js'
import { SortableRowContext } from './sortable-row-context.js'

/** A row dropped at a new place, between its new neighbors. */
export interface RowReorder<TData> {
  row: TData
  /** The row it now follows, or null at the top. */
  previous: TData | null
  /** The row it now precedes; null after the last loaded row, which while more pages load is not the end of the list. */
  next: TData | null
}

/** Rows take their place in the reordered data at once; the order a drop leads to, such as a tree keeping children below their parent, can differ from the one the drag showed. */
const snapAfterDrop = () => false

export function SortableDataGridRow<TData extends RowData>(
  props: DataGridRowProps<TData>,
) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: props.row.id, animateLayoutChanges: snapAfterDrop })
  const handle = useMemo(
    () => ({
      ...attributes,
      ...listeners,
      ref: setActivatorNodeRef,
      disabled: attributes['aria-disabled'],
    }),
    [attributes, listeners, setActivatorNodeRef],
  )
  return (
    <SortableRowContext value={handle}>
      <DataGridRow
        {...props}
        ref={setNodeRef}
        dragY={transform?.y ?? 0}
        transition={transition}
        dragging={isDragging}
      />
    </SortableRowContext>
  )
}

/** Keeps the dragged row on the loaded rows, so autoscroll stops at their end instead of growing the body. dnd-kit adds the scroll since the drag started after modifiers, so the bounds subtract it. */
function restrictToRows(
  activeIndex: number,
  rowCount: number,
  rowHeight: number,
): Modifier {
  const top = activeIndex * rowHeight
  const bottom = (rowCount - 1) * rowHeight - top
  return ({ transform, activatorEvent, activeNodeRect }) => {
    const body = (activatorEvent?.target as Element | null)?.closest('tbody')
    const scrolled =
      body && activeNodeRect
        ? activeNodeRect.top - top - body.getBoundingClientRect().top
        : 0
    return {
      ...transform,
      x: 0,
      y: Math.min(Math.max(transform.y, -top - scrolled), bottom - scrolled),
    }
  }
}

interface SortableRowsProps<TData extends RowData> {
  rows: Array<Row<TData>>
  rowHeight: number
  disabled?: boolean
  onReorder: (move: RowReorder<TData>) => void
  children: (activeIndex: number) => ReactNode
}

/** Drag-and-drop context of a grid whose rows reorder by their handle; renders `children` with the dragged row's index. */
export function SortableRows<TData extends RowData>({
  rows,
  rowHeight,
  disabled,
  onReorder,
  children,
}: SortableRowsProps<TData>) {
  const ids = useMemo(() => rows.map((row) => row.id), [rows])
  const reorder = useCallback(
    (from: number, to: number) => {
      const moved = arrayMove(rows, from, to)
      onReorder({
        row: moved[to]!.original,
        previous: moved[to - 1]?.original ?? null,
        next: moved[to + 1]?.original ?? null,
      })
    },
    [rows, onReorder],
  )
  const { activeId, dndProps } = useSortableDrag(ids, reorder)
  const portalContainer = useOptionalTheme()?.portalContainer
  const accessibility = useMemo(
    () => ({
      container:
        portalContainer ??
        (typeof document === 'undefined' ? undefined : document.body),
    }),
    [portalContainer],
  )
  const activeIndex = activeId === null ? -1 : ids.indexOf(activeId)
  const modifiers = useMemo(
    () => [restrictToRows(activeIndex, ids.length, rowHeight)],
    [activeIndex, ids.length, rowHeight],
  )
  return (
    <DndContext
      modifiers={modifiers}
      accessibility={accessibility}
      {...dndProps}
    >
      <SortableContext
        items={ids}
        strategy={verticalListSortingStrategy}
        disabled={disabled}
      >
        {children(activeIndex)}
      </SortableContext>
    </DndContext>
  )
}
