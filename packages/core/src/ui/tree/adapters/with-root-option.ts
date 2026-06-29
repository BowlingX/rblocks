import type { TreeDataSource, TreeNode } from '../tree-data-source.js'

/**
 * Wraps a {@link TreeDataSource} so a synthetic node appears as the first
 * top-level entry (a child of `rootId`). Useful for offering a selectable
 * "top level" / root option in a {@link TreeSelect} where the underlying data
 * has no node representing the root itself. All other lookups delegate to
 * `base`, and structure/node subscriptions are forwarded unchanged.
 *
 * @param base - The data source to wrap
 * @param rootNode - The synthetic node to inject (must have `parentId: null`)
 * @param rootId - The virtual root id used by the tree (defaults to 'root')
 */
export function withRootOption<TNode extends TreeNode>(
  base: TreeDataSource<TNode>,
  rootNode: TNode,
  rootId = 'root',
): TreeDataSource<TNode> {
  return {
    getChildren(parentId) {
      const children = base.getChildren(parentId)
      return parentId === rootId ? [rootNode.id, ...children] : children
    },
    getParent(nodeId) {
      return nodeId === rootNode.id ? null : base.getParent(nodeId)
    },
    getNode(nodeId) {
      return nodeId === rootNode.id ? rootNode : base.getNode(nodeId)
    },
    subscribe: base.subscribe?.bind(base),
    subscribeToNode: base.subscribeToNode?.bind(base),
  }
}
