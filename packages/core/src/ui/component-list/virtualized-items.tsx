'use client'

import {
  type RefObject,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'

import {
  type Range,
  defaultRangeExtractor,
  useVirtualizer,
} from '@tanstack/react-virtual'

import type { ComponentListRow } from './component-list-rows.js'

import {
  ComponentListCategory,
  type ComponentListCategoryProps,
} from './component-list-category.js'
import { ComponentListItem } from './component-list-item.js'
import styles from './styles.module.css'

const ITEM_HEIGHT = 152
const CATEGORY_HEIGHT = 37

export type Virtualizer = ReturnType<
  typeof useVirtualizer<HTMLDivElement, Element>
>

function stickyHeaderAt(headerRows: readonly number[], startIndex: number) {
  return headerRows.findLast((index) => index <= startIndex)
}

function rowKey(row: ComponentListRow) {
  return row.kind === 'header'
    ? `header:${row.category}`
    : `item:${row.entry.type}`
}

export interface VirtualizedItemsProps {
  virtualizerRef: RefObject<Virtualizer | null>
  rows: readonly ComponentListRow[]
  itemCount: number
  onToggleCategory: ComponentListCategoryProps['onToggle']
}

export function VirtualizedItems({
  virtualizerRef,
  rows,
  itemCount,
  onToggleCategory,
}: VirtualizedItemsProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const estimateSize = useCallback(
    (index: number) =>
      rows[index]?.kind === 'header' ? CATEGORY_HEIGHT : ITEM_HEIGHT,
    [rows],
  )
  const headerRows = useMemo(
    () => rows.flatMap((row, index) => (row.kind === 'header' ? [index] : [])),
    [rows],
  )
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range)
      const sticky = stickyHeaderAt(headerRows, range.startIndex)
      return sticky === undefined || indexes.includes(sticky)
        ? indexes
        : [sticky, ...indexes]
    },
    [headerRows],
  )
  const getItemKey = useCallback(
    (index: number) => {
      const row = rows[index]
      return row ? rowKey(row) : index
    },
    [rows],
  )

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize,
    getItemKey,
    rangeExtractor,
    scrollPaddingStart: headerRows.length > 0 ? CATEGORY_HEIGHT : 0,
    overscan: 3,
  })

  useImperativeHandle(virtualizerRef, () => virtualizer)

  const handleScrollRef = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRef.current = element
      if (element) {
        virtualizer.measure()
      }
    },
    [virtualizer],
  )

  const virtualItems = virtualizer.getVirtualItems()
  const stickyRow = stickyHeaderAt(
    headerRows,
    virtualizer.range?.startIndex ?? 0,
  )
  const totalSize = virtualizer.getTotalSize()

  const virtualListStyle = useMemo(() => ({ height: totalSize }), [totalSize])

  if (rows.length === 0) return null

  // FIXME: We have some a11y issue here: Element should have focusable content.
  // Not 100% how we can solve it, the spec seems
  return (
    <div
      ref={handleScrollRef}
      className={styles['listContainer']}
      role="presentation"
    >
      <div
        className={styles['virtualList']}
        style={virtualListStyle}
        role="presentation"
      >
        {virtualItems.map((virtualItem) => {
          const row = rows[virtualItem.index]
          if (!row) return null

          if (row.kind === 'header') {
            return (
              // oxlint-disable-next-line react-doctor/tanstack-virtual-measure-element-requires-data-index -- ComponentListCategory sets data-index from its rowIndex prop
              <ComponentListCategory
                key={virtualItem.key}
                category={row.category}
                count={row.count}
                collapsed={row.collapsed}
                stuck={virtualItem.index === stickyRow}
                rowIndex={virtualItem.index}
                virtualStart={virtualItem.start}
                onToggle={onToggleCategory}
                ref={virtualizer.measureElement}
              />
            )
          }

          return (
            // oxlint-disable-next-line react-doctor/tanstack-virtual-measure-element-requires-data-index -- ComponentListItem sets data-index from its rowIndex prop
            <ComponentListItem
              key={virtualItem.key}
              entry={row.entry}
              index={row.itemIndex}
              rowIndex={virtualItem.index}
              totalCount={itemCount}
              ref={virtualizer.measureElement}
              virtualStart={virtualItem.start}
            />
          )
        })}
      </div>
    </div>
  )
}
