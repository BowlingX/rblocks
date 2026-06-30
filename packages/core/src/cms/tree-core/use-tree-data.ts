import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import type { TreeNode } from '#/ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

export function useTreeData<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  rootId?: string,
  fetchPolicy: WatchQueryFetchPolicy = 'cache-and-network',
) {
  const queryVars = useMemo(() => ({ rootId: rootId ?? null }), [rootId])

  const { data, loading, subscribeToMore } = useQuery(
    descriptor.operations.fetchSubtree,
    {
      variables: queryVars,
      fetchPolicy,
    },
  )

  const rows = useMemo(
    () => descriptor.readSubtreeRows(data),
    [data, descriptor],
  )

  const allNodes = useMemo<TRow[]>(() => rows ?? [], [rows])

  const dataSource = useMemo(
    () => (rows === undefined ? null : descriptor.createDataSource(allNodes)),
    [rows, allNodes, descriptor],
  )

  return { queryVars, loading, subscribeToMore, allNodes, dataSource }
}
