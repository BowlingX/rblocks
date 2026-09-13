import { useEffect } from 'react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type {
  TreeDescriptor,
  TreeOperations,
  TreeRowLike,
  TreeSubscribeToMore,
} from './types.js'

import { treeChangeUpdater } from './tree-change-updater.js'

export function useTreeChangeSubscription<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  subscribeToMore: TreeSubscribeToMore<TOps>,
) {
  useEffect(
    () =>
      subscribeToMore({
        document: descriptor.operations.subscription,
        updateQuery: treeChangeUpdater(descriptor),
      }),
    [subscribeToMore, descriptor],
  )
}
