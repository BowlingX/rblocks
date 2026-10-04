import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { nextOrderIndex } from '#cms/tree-order'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { getSiblings } from './compute-drop-target.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'

export type SubtreeSource<
  TOps extends TreeOperations = TreeOperations,
  TRow extends TreeRowLike = TreeRowLike,
  TNode extends TreeNode = TreeNode,
> = Pick<TreeDescriptor<TOps, TRow, TNode>, 'operations' | 'readSubtreeRows'>

export function useNextOrderIndex<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(tree: SubtreeSource<TOps, TRow, TNode>) {
  const client = useApolloClient()
  return useCallback(
    (parentId: string | null) => {
      const data = client.readQuery({
        query: tree.operations.fetchSubtree,
        variables: ROOT_SUBTREE_VARS,
      })
      return nextOrderIndex(
        getSiblings(tree.readSubtreeRows(data) ?? [], parentId),
      )
    },
    [client, tree],
  )
}
