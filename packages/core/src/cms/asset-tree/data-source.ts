import type {
  AssetTreeNodeType,
  AssetTreeRowFragment as AssetTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { createTreeDataSource } from '#cms/tree-core'

export type AssetTreeNodeKind = AssetTreeNodeType

export interface AssetTreeNode extends TreeNode {
  slug: string | null
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  assetId: string | null
  nodeType: AssetTreeNodeKind
}

function mapAssetRow(node: AssetTreeRow): AssetTreeNode {
  return {
    id: node.rowId,
    parentId: node.parentId ?? null,
    hasChildren: false,
    slug: node.slug ?? null,
    slugPath: node.slugPath ?? null,
    orderIndex: node.orderIndex,
    sortPath: node.sortPath,
    name: node.name,
    assetId: node.__typename === 'AssetNode' ? (node.assetId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'asset',
  }
}

export function createAssetTreeDataSource(
  nodes: AssetTreeRow[],
  rootId = 'root',
): TreeDataSource<AssetTreeNode> {
  const folders = nodes.filter((node) => node.nodeType === 'folder')
  return createTreeDataSource(folders, mapAssetRow, rootId)
}
