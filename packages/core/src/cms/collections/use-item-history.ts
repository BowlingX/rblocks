'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { toVersionRows } from '#cms/restore'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

import {
  CollectionItemHistoryQuery,
  CollectionItemHistoryRowFragment,
} from './operations.js'

const PAGE_SIZE = 30

/** The published versions of a collection item, newest first. */
export function useItemHistory(itemId: string | null) {
  const variables = useMemo(
    () => ({ itemId: itemId ?? '', first: PAGE_SIZE }),
    [itemId],
  )
  const historyQuery = useQuery(CollectionItemHistoryQuery, {
    variables,
    skip: !itemId,
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading, fetchMore, refetch } = historyQuery
  const connection = data?.collectionItem?.histories
  const versions = useFragment(
    CollectionItemHistoryRowFragment,
    useCompactNodes(connection?.nodes),
  )
  const rows = useMemo(() => toVersionRows(versions), [versions])
  const pagination = useFetchMorePagination(connection, fetchMore, variables)
  const refresh = useQueryRefresh(historyQuery, connection !== undefined)
  return { rows, loading, refetch, refresh, ...pagination }
}
