import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

export function useTreeRows<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  rootId?: string,
  fetchPolicy: WatchQueryFetchPolicy = 'cache-and-network',
  skip = false,
) {
  const queryVars = useMemo(() => ({ rootId: rootId ?? null }), [rootId])

  const { data, loading, error, subscribeToMore, refetch } = useQuery(
    descriptor.operations.fetchSubtree,
    {
      variables: queryVars,
      fetchPolicy,
      skip,
    },
  )

  const rows = useMemo(
    () => descriptor.readSubtreeRows(data),
    [data, descriptor],
  )

  const allNodes = useMemo<TRow[]>(() => rows ?? [], [rows])

  return { queryVars, loading, error, rows, subscribeToMore, refetch, allNodes }
}
