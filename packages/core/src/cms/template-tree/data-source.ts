import type {
  TemplateTreeNodeType,
  TemplateTreeRowFragment as TemplateTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { createTreeDataSource } from '#cms/tree-core'

export type TemplateTreeNodeKind = TemplateTreeNodeType

export interface TemplateTreeNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  documentId: string | null
  nodeType: TemplateTreeNodeKind
  icon: string | null
}

function mapTemplateRow(node: TemplateTreeRow): TemplateTreeNode {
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
    documentId:
      node.__typename === 'Template' ? (node.documentId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'template',
  }
}

export function createTemplateTreeDataSource(
  nodes: TemplateTreeRow[],
  rootId = 'root',
): TreeDataSource<TemplateTreeNode> {
  return createTreeDataSource(nodes, mapTemplateRow, rootId)
}
