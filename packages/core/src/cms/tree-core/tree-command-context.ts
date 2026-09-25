import type { RefObject } from 'react'

import type { MessageDescriptor } from 'react-intl'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'
import type { usePendingIds } from './use-pending-ids.js'

export interface TreeCommandContext<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
> {
  descriptor: TreeDescriptor<TOps, TRow, TNode>
  queryVars: { rootId: string | null }
  nodesRef: RefObject<TRow[]>
  pending: ReturnType<typeof usePendingIds>
  notifyError: (message: MessageDescriptor) => void
}
