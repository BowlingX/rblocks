import type {
  SymbolTreeNodeType,
  SymbolTreeRowFragment as SymbolTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { createTreeDataSource } from '#cms/tree-core'

export type SymbolTreeNodeKind = SymbolTreeNodeType

export interface SymbolTreeNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  documentId: string | null
  nodeType: SymbolTreeNodeKind
  icon: string | null
}

function mapSymbolRow(node: SymbolTreeRow): SymbolTreeNode {
  return {
    id: node.rowId,
    parentId: node.parentId ?? null,
    hasChildren: false,
    slug: node.slug ?? null,
    slugPath: node.slugPath ?? null,
    orderIndex: node.orderIndex,
    sortPath: node.sortPath,
    name: node.name,
    icon: node.icon ?? null,
    documentId: node.__typename === 'Symbol' ? (node.documentId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'symbol',
  }
}

export function createSymbolTreeDataSource(
  nodes: SymbolTreeRow[],
  rootId = 'root',
): TreeDataSource<SymbolTreeNode> {
  return createTreeDataSource(nodes, mapSymbolRow, rootId)
}
