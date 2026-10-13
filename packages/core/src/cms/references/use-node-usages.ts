'use client'

import { useMemo } from 'react'

import type { ErrorLike, NetworkStatus } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { type FragmentType, useFragment } from '#gql/fragment-masking.js'

import { groupUsages } from './group-usages.js'
import {
  ItemUsagesQuery,
  NodeUsagesQuery,
  UsageReferenceFragment,
} from './operations.js'

const PAGE_SIZE = 50

type UsageNodes =
  | ReadonlyArray<FragmentType<typeof UsageReferenceFragment> | null>
  | null
  | undefined

interface UsageConnection {
  nodes: UsageNodes
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
  totalCount: number
}

interface UsageQueryState<TVariables extends object> {
  loading: boolean
  networkStatus: NetworkStatus
  error?: ErrorLike
  fetchMore: Parameters<typeof useFetchMorePagination<TVariables>>[1]
  refetch: () => Promise<unknown>
}

/** Unmasks usage references and groups them into one row per referencing variant or item. */
export function useUsageRows(nodes: UsageNodes) {
  const refs = useFragment(UsageReferenceFragment, useCompactNodes(nodes))
  const rows = useMemo(() => groupUsages(refs), [refs])
  return { refs, rows }
}

function usePagedUsages<TVariables extends object>(
  connection: UsageConnection | null | undefined,
  state: UsageQueryState<TVariables>,
  variables: TVariables,
) {
  const { loading, error, fetchMore } = state
  const pagination = useFetchMorePagination(connection, fetchMore, variables)
  const { refs, rows } = useUsageRows(connection?.nodes)
  const refresh = useQueryRefresh(state, Boolean(connection))
  return {
    rows,
    loadedCount: refs.length,
    ...pagination,
    loading: loading && !connection,
    error,
    refresh,
  }
}

/** References to the tree node and its subtree, with `danglingOnly` just those a delete would break; skipped while `nodeId` is null. */
export function useNodeUsages(nodeId: string | null, danglingOnly: boolean) {
  const variables = useMemo(
    () => ({ nodeId: nodeId ?? '', danglingOnly, first: PAGE_SIZE }),
    [nodeId, danglingOnly],
  )
  const { data, ...state } = useQuery(NodeUsagesQuery, {
    variables,
    skip: !nodeId,
    fetchPolicy: 'network-only',
  })
  return usePagedUsages(data?.treeNodeUsages, state, variables)
}

/** References to collection items, and to the items a delete of them takes along in their trees, from documents and other items, leaving out those among the items; skipped while `itemIds` is null. */
export function useItemUsages(itemIds: readonly string[] | null) {
  const variables = useMemo(
    () => ({ itemIds: [...(itemIds ?? [])], first: PAGE_SIZE }),
    [itemIds],
  )
  const { data, ...state } = useQuery(ItemUsagesQuery, {
    variables,
    skip: !itemIds?.length,
    fetchPolicy: 'network-only',
  })
  return usePagedUsages(data?.collectionItemUsages, state, variables)
}

export type NodeUsages = ReturnType<typeof useNodeUsages>
