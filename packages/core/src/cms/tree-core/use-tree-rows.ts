import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'

export function useTreeRows<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  fetchPolicy: WatchQueryFetchPolicy = 'cache-and-network',
  skip = false,
) {
  const queryVars = ROOT_SUBTREE_VARS

  const { data, loading, error, refetch } = useQuery(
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

  return { queryVars, loading, error, rows, refetch, allNodes }
}
