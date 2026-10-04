import {
  createTreeDataSource,
  treeRowNode,
  type TreeRowNode,
} from '#cms/tree-core'

import type {
  DocumentTreeNodeType,
  DocumentTreeRowFragment as DocumentTreeRow,
} from '../../gql/graphql.js'
import type { TreeDataSource } from '../../ui/tree/tree-data-source.js'

export type DocumentTreeNodeKind = DocumentTreeNodeType

export interface DocumentTreeNode extends TreeRowNode {
  type: string | null
  documentId: string | null
  nodeType: DocumentTreeNodeKind
  icon: string | null
}

function pageFields(node: DocumentTreeRow) {
  if (node.__typename !== 'PageNode') {
    return { slugPath: null, type: null, documentId: null }
  }
  return {
    slugPath: node.slugPath ?? null,
    type: node.type ?? null,
    documentId: node.documentId ?? null,
  }
}

function mapDocumentRow(node: DocumentTreeRow): DocumentTreeNode {
  return treeRowNode(node, {
    icon: node.icon ?? null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'document',
    ...pageFields(node),
  })
}

export function createDocumentTreeDataSource(
  nodes: DocumentTreeRow[],
  rootId = 'root',
): TreeDataSource<DocumentTreeNode> {
  return createTreeDataSource(nodes, mapDocumentRow, rootId)
}
