import type { FetchSubtreeQuery } from '../../gql/graphql.js'
import type {
  TreeDataSource,
  TreeNode,
} from '../../ui/tree/tree-data-source.js'

type FetchSubtreeNode = NonNullable<
  NonNullable<FetchSubtreeQuery['fetchSubtree']>['nodes'][number]
>

export interface DocumentTreeNode extends TreeNode {
  slug: string
  slugPath: string
  orderIndex: string
  sortPath: string
  metadata: unknown
  documentId: string | null
}

export function createDocumentTreeDataSource(
  nodes: FetchSubtreeNode[],
  rootId = 'root',
): TreeDataSource<DocumentTreeNode> {
  const sorted = nodes.toSorted((a, b) =>
    a.sortPath < b.sortPath ? -1 : a.sortPath > b.sortPath ? 1 : 0,
  )

  const nodeMap = new Map<string, DocumentTreeNode>()
  const childrenMap = new Map<string, string[]>()
  const rootChildren: string[] = []

  for (const node of sorted) {
    nodeMap.set(node.rowId, {
      id: node.rowId,
      parentId: node.parentId ?? null,
      hasChildren: false,
      slug: node.slug,
      slugPath: node.slugPath,
      orderIndex: node.orderIndex,
      sortPath: node.sortPath,
      metadata: node.metadata,
      documentId: node.documentId ?? null,
    })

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
