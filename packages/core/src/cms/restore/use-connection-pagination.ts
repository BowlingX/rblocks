'use client'

import { useCallback, useState } from 'react'

interface CursorConnection {
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
  totalCount: number
}

export function useConnectionPagination(
  connection: CursorConnection | null | undefined,
  fetchMore: (after: string) => Promise<unknown>,
) {
  const [loadingMore, setLoadingMore] = useState(false)
  const hasNextPage = connection?.pageInfo.hasNextPage ?? false
  const endCursor = connection?.pageInfo.endCursor ?? null

  const loadMore = useCallback(async () => {
    if (!hasNextPage || !endCursor || loadingMore) return
    setLoadingMore(true)
    try {
      await fetchMore(endCursor)
    } finally {
      setLoadingMore(false)
    }
  }, [hasNextPage, endCursor, loadingMore, fetchMore])

  return {
    loadingMore,
    hasNextPage,
    totalCount: connection?.totalCount ?? 0,
    loadMore,
  }
}
