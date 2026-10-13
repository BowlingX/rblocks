import { type RefObject, useCallback } from 'react'

import {
  type Range,
  defaultRangeExtractor,
  useVirtualizer,
} from '@tanstack/react-virtual'

export const TREE_ITEM_HEIGHT = 32

/** Row height of a tree whose nodes show a description line. */
export const TREE_DESCRIBED_ITEM_HEIGHT = 44

/** Virtualizes the flat rows, keeping the dragged row mounted even when it scrolls out of view. */
export function useTreeVirtualizer(
  treeRef: RefObject<HTMLDivElement | null>,
  count: number,
  draggedIndex: number,
  itemHeight: number,
) {
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range)
      if (draggedIndex < 0 || indexes.includes(draggedIndex)) return indexes
      return draggedIndex < range.startIndex
        ? [draggedIndex, ...indexes]
        : [...indexes, draggedIndex]
    },
    [draggedIndex],
  )

  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => treeRef.current,
    estimateSize: () => itemHeight,
    overscan: 10, // Increased to reduce issues with keyboard navigation to virtualized nodes
    rangeExtractor,
  })

  const scrollToIndex = useCallback(
    (index: number) => {
      // Use 'auto' align with instant behavior for reliable keyboard navigation
      virtualizer.scrollToIndex(index, {
        align: 'auto',
        behavior: 'auto', // Instant scroll to avoid race conditions
      })
    },
    [virtualizer],
  )

  return { virtualizer, scrollToIndex }
}
