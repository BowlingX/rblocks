import { useEffect } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'
import { treeChangeBatch } from './tree-change-batch.js'

/** Keeps the cached whole-tree query in sync with tree-change events. */
export function useTreeChangeSubscription<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  variables: { rootId: string | null } = ROOT_SUBTREE_VARS,
) {
  const client = useApolloClient()
  useEffect(() => {
    const batch = treeChangeBatch(descriptor, client, variables)
    const subscription = client
      .subscribe({ query: descriptor.operations.subscription })
      .subscribe({ next: ({ data }) => batch.enqueue(data) })
    return () => {
      subscription.unsubscribe()
      batch.cancel()
    }
  }, [client, descriptor, variables])
}
