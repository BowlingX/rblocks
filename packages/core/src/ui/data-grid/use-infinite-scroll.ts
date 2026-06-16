'use client'

import { useEffect } from 'react'

import type { Virtualizer } from '@tanstack/react-virtual'

interface UseInfiniteScrollOptions {
  rowVirtualizer: Virtualizer<HTMLDivElement, Element>
  rowCount: number
  hasNextPage: boolean
  isLoadingMore: boolean
  onLoadMore?: () => void
  threshold: number
}

export function useInfiniteScroll({
  rowVirtualizer,
  rowCount,
  hasNextPage,
  isLoadingMore,
  onLoadMore,
  threshold,
}: UseInfiniteScrollOptions) {
  const lastItem = rowVirtualizer.getVirtualItems().at(-1)
  const lastIndex = lastItem ? lastItem.index : -1

  useEffect(() => {
    if (!onLoadMore || !hasNextPage || isLoadingMore || rowCount === 0) return
    if (lastIndex >= rowCount - 1 - threshold) {
      onLoadMore()
    }
  }, [lastIndex, rowCount, hasNextPage, isLoadingMore, threshold, onLoadMore])
}
