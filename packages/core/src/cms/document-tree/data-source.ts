import type { DocumentTreeRowFragment as DocumentTreeRow } from '../../gql/graphql.js'
import type {
  TreeDataSource,
  TreeNode,
} from '../../ui/tree/tree-data-source.js'

export type DocumentTreeNodeKind = 'document' | 'folder'

export interface DocumentTreeNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  type: string | null
  documentId: string | null
  nodeType: DocumentTreeNodeKind
}

function readDocumentFields(node: DocumentTreeRow) {
  if (node.__typename === 'PageNode') {
    return {
      slugPath: node.slugPath ?? null,
      type: node.type ?? null,
      documentId: node.documentId ?? null,
    }
  }
  return { slugPath: null, type: null, documentId: null }
}

export function createDocumentTreeDataSource(
  nodes: DocumentTreeRow[],
  rootId = 'root',
): TreeDataSource<DocumentTreeNode> {
  const sorted = nodes.toSorted((a, b) =>
    a.sortPath < b.sortPath ? -1 : a.sortPath > b.sortPath ? 1 : 0,
  )

  const nodeMap = new Map<string, DocumentTreeNode>()
  const childrenMap = new Map<string, string[]>()
  const rootChildren: string[] = []

  for (const node of sorted) {
    const docFields = readDocumentFields(node)
    nodeMap.set(node.rowId, {
      id: node.rowId,
      parentId: node.parentId ?? null,
      hasChildren: false,
      slug: node.slug ?? null,
      slugPath: docFields.slugPath,
      orderIndex: node.orderIndex,
      sortPath: node.sortPath,
      name: node.name,
      type: docFields.type,
      documentId: docFields.documentId,
      nodeType: node.nodeType === 'folder' ? 'folder' : 'document',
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
