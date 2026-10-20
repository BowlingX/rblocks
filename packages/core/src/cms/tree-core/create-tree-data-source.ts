import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeRowLike } from './types.js'

export interface TreeRowNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
}

/** The shared row fields plus the tree's own `fields`, which win on overlap. */
export function treeRowNode<TFields extends object>(
  row: TreeRowLike,
  fields: TFields,
): TreeRowNode & TFields {
  return {
    id: row.rowId,
    parentId: row.parentId ?? null,
    hasChildren: false,
    slug: row.slug ?? null,
    slugPath: row.slugPath ?? null,
    orderIndex: row.orderIndex,
    sortPath: row.sortPath,
    name: row.name,
    ...fields,
  }
}

const compareKeys = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export function createTreeDataSource<
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(nodes: TRow[], mapRow: (row: TRow) => TNode): TreeDataSource<TNode> {
  const sorted = nodes.toSorted(
    (a, b) =>
      compareKeys(a.sortPath, b.sortPath) || compareKeys(a.rowId, b.rowId),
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
      if (parentId === 'root') return rootChildren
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
