import type {
  TemplateTreeNodeType,
  TemplateTreeRowFragment as TemplateTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree/tree-data-source.js'

import {
  createTreeDataSource,
  treeRowNode,
  type TreeRowNode,
} from '#cms/tree-core'

export type TemplateTreeNodeKind = TemplateTreeNodeType

export interface TemplateTreeNode extends TreeRowNode {
  documentId: string | null
  nodeType: TemplateTreeNodeKind
  icon: string | null
}

function mapTemplateRow(node: TemplateTreeRow): TemplateTreeNode {
  return treeRowNode(node, {
    icon: node.icon ?? null,
    documentId:
      node.__typename === 'Template' ? (node.documentId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'template',
  })
}

export function createTemplateTreeDataSource(
  nodes: TemplateTreeRow[],
  rootId = 'root',
): TreeDataSource<TemplateTreeNode> {
  return createTreeDataSource(nodes, mapTemplateRow, rootId)
}
