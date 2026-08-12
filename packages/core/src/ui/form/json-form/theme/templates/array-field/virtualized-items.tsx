'use client'

import {
  type CSSProperties,
  type ReactElement,
  type RefObject,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'

import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { type Virtualizer, useVirtualizer } from '@tanstack/react-virtual'

import { computeRenderedSlots } from './rendered-slots.js'
import {
  WINDOW_TARGET_OPTIONS,
  isWindowTarget,
  useScrollTargetMargin,
} from './scroll-target.js'
import styles from './styles.module.css'
import { VirtualizedRow } from './virtualized-row.js'

export type ArrayVirtualizer = Virtualizer<HTMLElement, Element>

const ITEM_HEIGHT = 44
const UNION_ITEM_HEIGHT = 96
const OVERSCAN = 2

interface VirtualizedSortableItemsProps {
  items: ReactElement[]
  isUnion: boolean
  activeId: string | null
  virtualizerRef?: RefObject<ArrayVirtualizer | null>
}

export function VirtualizedSortableItems({
  items,
  isUnion,
  activeId,
  virtualizerRef,
}: VirtualizedSortableItemsProps) {
  const itemIds = useMemo(() => items.map((item) => item.key ?? ''), [items])
  const { scrollTarget, scrollMargin, handleContainerRef } =
    useScrollTargetMargin(items.length)

  const estimateSize = useCallback(
    () => (isUnion ? UNION_ITEM_HEIGHT : ITEM_HEIGHT),
    [isUnion],
  )

  const itemIdsRef = useRef(itemIds)
  itemIdsRef.current = itemIds
  const getItemKey = useCallback(
    (index: number) => itemIdsRef.current[index] ?? String(index),
    [],
  )

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollTarget as HTMLElement | null,
    estimateSize,
    overscan: OVERSCAN,
    getItemKey,
    scrollMargin,
    ...(scrollTarget && isWindowTarget(scrollTarget)
      ? WINDOW_TARGET_OPTIONS
      : undefined),
  })

  useImperativeHandle(virtualizerRef, () => virtualizer)

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()

  const hasScrollElement = scrollTarget !== null
  const hasLayout =
    hasScrollElement && (virtualizer.scrollRect?.height ?? 0) > 0
  const renderedSlots = computeRenderedSlots({
    hasScrollElement,
    hasLayout,
    virtualItems,
    scrollMargin,
    activeId,
    itemIds,
    itemCount: items.length,
    estimateSize,
  })

  const containerStyle = useMemo<CSSProperties>(
    () => ({ height: totalSize }),
    [totalSize],
  )

  return (
    <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
      <div
        ref={handleContainerRef}
        className={styles['virtualized']}
        style={containerStyle}
      >
        {Array.from(renderedSlots.entries()).map(([index, start]) => {
          const item = items[index]
          if (!item) return null
          const id = itemIds[index] ?? ''
          return (
            <VirtualizedRow
              key={id || index}
              index={index}
              start={start}
              isFirst={index === 0}
              isDragging={id === activeId}
              measureRef={virtualizer.measureElement}
            >
              {item}
            </VirtualizedRow>
          )
        })}
      </div>
    </SortableContext>
  )
}
