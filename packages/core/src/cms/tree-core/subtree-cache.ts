import type { ApolloCache } from '@apollo/client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

/** Rewrites the cached subtree rows; `apply` returns null to keep them unchanged. */
export function updateSubtreeRows<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  cache: ApolloCache,
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  variables: { rootId: string | null },
  apply: (rows: TRow[]) => TRow[] | null,
) {
  cache.updateQuery(
    { query: descriptor.operations.fetchSubtree, variables },
    (prev) => {
      const existing = descriptor.readSubtreeRows(prev)
      if (!prev || existing === undefined) return prev
      const rows = apply(existing)
      return rows ? descriptor.writeSubtreeRows(prev, rows) : prev
    },
  )
}
