'use client'

import { useCallback } from 'react'

import { NetworkStatus } from '@apollo/client'
import { noop } from 'es-toolkit'

import type { DataGridRefresh } from '#ui/data-grid'

interface QueryState {
  loading: boolean
  networkStatus: NetworkStatus
}

interface Refetchable {
  refetch: () => Promise<unknown>
}

/** Whether a query that already shows data reloads it in the background; loading further pages is no refresh. */
export const isRefreshing = (
  { loading, networkStatus }: QueryState,
  shown: boolean,
) => shown && loading && networkStatus !== NetworkStatus.fetchMore

/** A grid's refresh state for `query`; a refresh also refetches `also`, e.g. a count. */
export function useQueryRefresh(
  query: QueryState & Refetchable,
  shown: boolean,
  also?: Refetchable,
): DataGridRefresh {
  const { refetch } = query
  const alsoRefetch = also?.refetch
  const onRefresh = useCallback(() => {
    refetch().catch(noop)
    alsoRefetch?.().catch(noop)
  }, [refetch, alsoRefetch])
  return { isRefreshing: isRefreshing(query, shown), onRefresh }
}
