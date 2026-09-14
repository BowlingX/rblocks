import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { useTreeRows } from './use-tree-rows.js'

export function useTreeData<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  rootId?: string,
  fetchPolicy: WatchQueryFetchPolicy = 'cache-and-network',
  skip = false,
) {
  const {
    queryVars,
    loading,
    error,
    rows,
    subscribeToMore,
    refetch,
    allNodes,
  } = useTreeRows(descriptor, rootId, fetchPolicy, skip)

  const dataSource = useMemo(
    () => (rows === undefined ? null : descriptor.createDataSource(allNodes)),
    [rows, allNodes, descriptor],
  )

  return {
    queryVars,
    loading,
    error,
    rows,
    subscribeToMore,
    refetch,
    allNodes,
    dataSource,
  }
}
