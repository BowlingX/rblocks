'use client'

import {
  type CSSProperties,
  type ReactElement,
  type RefObject,
  useCallback,
  useImperativeHandle,
  useMemo,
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

const ITEM_HEIGHT = 49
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
  const { scrollTarget, scrollMargin, viewport, handleContainerRef } =
    useScrollTargetMargin(items.length)

  const estimateSize = useCallback(
    () => (isUnion ? UNION_ITEM_HEIGHT : ITEM_HEIGHT),
    [isUnion],
  )

  const getItemKey = useCallback(
    (index: number) => itemIds[index] ?? String(index),
    [itemIds],
  )

  const virtualizer = useVirtualizer({
    count: items.length,
    // Without the viewport's size the first render would hold every row.
    enabled: scrollTarget !== null,
    initialRect: viewport,
    getScrollElement: () => scrollTarget as HTMLElement | null,
    estimateSize,
    overscan: OVERSCAN,
    getItemKey,
    scrollMargin,
    useAnimationFrameWithResizeObserver: true,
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
              key={id}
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
