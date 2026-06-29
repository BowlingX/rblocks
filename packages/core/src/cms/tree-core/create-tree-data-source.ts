import type { TreeDataSource, TreeNode } from '#/ui/tree/tree-data-source.js'

import type { TreeRowLike } from './types.js'

export function createTreeDataSource<
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  nodes: TRow[],
  mapRow: (row: TRow) => TNode,
  rootId = 'root',
): TreeDataSource<TNode> {
  const sorted = nodes.toSorted((a, b) =>
    a.sortPath < b.sortPath ? -1 : a.sortPath > b.sortPath ? 1 : 0,
  )

  const nodeMap = new Map<string, TNode>()
  const childrenMap = new Map<string, string[]>()
  const rootChildren: string[] = []

  for (const node of sorted) {
    nodeMap.set(node.rowId, mapRow(node))

    if (node.parentId) {
      const siblings = childrenMap.get(node.parentId) ?? []
      siblings.push(node.rowId)
      childrenMap.set(node.parentId, siblings)
    } else {
      rootChildren.push(node.rowId)
    }
  }

  for (const [, node] of nodeMap) {
    node.hasChildren = (childrenMap.get(node.id)?.length ?? 0) > 0
  }

  return {
    getChildren(parentId: string) {
      if (parentId === rootId) return rootChildren
      return childrenMap.get(parentId) ?? []
    },
    getParent(nodeId: string) {
      return nodeMap.get(nodeId)?.parentId ?? null
    },
    getNode(nodeId: string) {
      return nodeMap.get(nodeId) ?? null
    },
  }
}
