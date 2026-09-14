import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type {
  TreeChange,
  TreeDescriptor,
  TreeOperations,
  TreeRowLike,
  TreeSubscribeToMore,
} from './types.js'

function applyTreeChange<TRow extends TreeRowLike>(
  existing: TRow[],
  change: TreeChange<TRow>,
): TRow[] | null {
  if (change.event === 'delete') {
    if (!change.id) return null
    const nodes = existing.filter((n) => n.rowId !== change.id)
    return nodes.length === existing.length ? null : nodes
  }
  const row = change.row
  if (!row) return null
  if (change.event === 'create') {
    return existing.some((n) => n.rowId === row.rowId)
      ? null
      : [...existing, row]
  }
  if (change.event === 'update') {
    return existing.map((n) => (n.rowId === row.rowId ? row : n))
  }
  return null
}

export function treeChangeUpdater<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
): Parameters<TreeSubscribeToMore<TOps>>[0]['updateQuery'] {
  return (prev, { subscriptionData }) => {
    const change = descriptor.readChange(subscriptionData.data)
    if (!change) return prev
    const existing = descriptor.readSubtreeRows(prev)
    if (existing === undefined) return prev
    const nodes = applyTreeChange(existing, change)
    return nodes ? descriptor.writeSubtreeRows(prev, nodes) : prev
  }
}
