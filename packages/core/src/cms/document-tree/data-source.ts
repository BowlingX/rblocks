import { createTreeDataSource } from '#cms/tree-core'

import type {
  DocumentTreeNodeType,
  DocumentTreeRowFragment as DocumentTreeRow,
} from '../../gql/graphql.js'
import type {
  TreeDataSource,
  TreeNode,
} from '../../ui/tree/tree-data-source.js'

export type DocumentTreeNodeKind = DocumentTreeNodeType

export interface DocumentTreeNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  type: string | null
  documentId: string | null
  nodeType: DocumentTreeNodeKind
  icon: string | null
}

function mapDocumentRow(node: DocumentTreeRow): DocumentTreeNode {
  const isPage = node.__typename === 'PageNode'
  return {
    id: node.rowId,
    parentId: node.parentId ?? null,
    hasChildren: false,
    slug: node.slug ?? null,
    slugPath: isPage ? (node.slugPath ?? null) : null,
    orderIndex: node.orderIndex,
    sortPath: node.sortPath,
    name: node.name,
    icon: node.icon ?? null,
    type: isPage ? (node.type ?? null) : null,
    documentId: isPage ? (node.documentId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'document',
  }
}

export function createDocumentTreeDataSource(
  nodes: DocumentTreeRow[],
  rootId = 'root',
): TreeDataSource<DocumentTreeNode> {
  return createTreeDataSource(nodes, mapDocumentRow, rootId)
}
