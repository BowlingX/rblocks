import type {
  AssetTreeNodeType,
  AssetTreeRowFragment as AssetTreeRow,
} from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree/tree-data-source.js'

import {
  createTreeDataSource,
  treeRowNode,
  type TreeRowNode,
} from '#cms/tree-core'

export type AssetTreeNodeKind = AssetTreeNodeType

export interface AssetTreeNode extends TreeRowNode {
  assetId: string | null
  nodeType: AssetTreeNodeKind
}

function mapAssetRow(node: AssetTreeRow): AssetTreeNode {
  return treeRowNode(node, {
    assetId: node.__typename === 'AssetNode' ? (node.assetId ?? null) : null,
    nodeType: node.nodeType === 'folder' ? 'folder' : 'asset',
  })
}

export function createAssetTreeDataSource(
  nodes: AssetTreeRow[],
  rootId = 'root',
): TreeDataSource<AssetTreeNode> {
  const folders = nodes.filter((node) => node.nodeType === 'folder')
  return createTreeDataSource(folders, mapAssetRow, rootId)
}
