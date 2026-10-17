'use client'

import { useCallback, useState } from 'react'

interface CursorConnection {
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
  totalCount?: number
}

/**
 * Loading lasts until a newer connection arrives: Apollo delivers the merged page after the
 * `fetchMore` promise settles and drops that delivery for `network-only` queries while another
 * fetch is in flight, so a request started in between would loop on the same cursor.
 */
export function useConnectionPagination(
  /** Keeps its identity until its data changes, as Apollo results do. */
  connection: CursorConnection | null | undefined,
  fetchMore: (after: string) => Promise<unknown>,
) {
  const [requestedFrom, setRequestedFrom] = useState<CursorConnection | null>(
    null,
  )
  const loadingMore = requestedFrom !== null && requestedFrom === connection
  const hasNextPage = connection?.pageInfo.hasNextPage ?? false
  const endCursor = connection?.pageInfo.endCursor ?? null

  const loadMore = useCallback(async () => {
    if (!connection || !endCursor || !hasNextPage || loadingMore) return
    setRequestedFrom(connection)
    await fetchMore(endCursor).catch(() => setRequestedFrom(null))
  }, [connection, hasNextPage, endCursor, loadingMore, fetchMore])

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
