'use client'

import { useCallback, useState } from 'react'

import { noop } from 'es-toolkit'

interface CursorConnection {
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
  totalCount?: number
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
      await fetchMore(endCursor).catch(noop)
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

/** {@link useConnectionPagination} for queries whose next page is the same variables plus `after`. */
export function useFetchMorePagination<TVariables extends object>(
  connection: CursorConnection | null | undefined,
  fetchMore: (options: {
    variables: TVariables & { after: string }
  }) => Promise<unknown>,
  variables: TVariables,
) {
  const fetchMoreAfter = useCallback(
    (after: string) => fetchMore({ variables: { ...variables, after } }),
    [fetchMore, variables],
  )
  return useConnectionPagination(connection, fetchMoreAfter)
}
