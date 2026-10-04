import type {
  SymbolTreeNodeType,
  SymbolTreeRowFragment as SymbolTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree/tree-data-source.js'

import {
  createTreeDataSource,
  treeRowNode,
  type TreeRowNode,
} from '#cms/tree-core'

export type SymbolTreeNodeKind = SymbolTreeNodeType

export interface SymbolTreeNode extends TreeRowNode {
  documentId: string | null
  nodeType: SymbolTreeNodeKind
  icon: string | null
}

function mapSymbolRow(node: SymbolTreeRow): SymbolTreeNode {
  return treeRowNode(node, {
    icon: node.icon ?? null,
    documentId: node.__typename === 'Symbol' ? (node.documentId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'symbol',
  })
}

export function createSymbolTreeDataSource(
  nodes: SymbolTreeRow[],
  rootId = 'root',
): TreeDataSource<SymbolTreeNode> {
  return createTreeDataSource(nodes, mapSymbolRow, rootId)
}
