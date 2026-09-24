import type { TreeDataSource, TreeNode } from '../tree-data-source.js'

/** Wraps a {@link TreeDataSource} so nodes matching `isHidden` are left out of every child list. */
export function withoutNodes<TNode extends TreeNode>(
  base: TreeDataSource<TNode>,
  isHidden: (node: TNode) => boolean,
): TreeDataSource<TNode> {
  return {
    getChildren(parentId) {
      return base.getChildren(parentId).filter((id) => {
        const node = base.getNode(id)
        return !node || !isHidden(node)
      })
    },
    getParent: (nodeId) => base.getParent(nodeId),
    getNode: (nodeId) => base.getNode(nodeId),
    subscribe: base.subscribe?.bind(base),
    subscribeToNode: base.subscribeToNode?.bind(base),
  }
}
