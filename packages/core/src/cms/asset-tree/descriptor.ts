import type { AssetTreeRowFragment as AssetTreeRow } from '#gql/graphql.js'

import { defineTreeDescriptor } from '#cms/tree-core'
import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'

import { createAssetTreeDataSource, type AssetTreeNode } from './data-source.js'
import {
  AddAssetNodeMutation,
  AssetTreeChangedSubscription,
  DeleteAssetNodeMutation,
  FetchAssetFolderSubtreeQuery,
  MoveAssetNodeMutation,
  RenameAssetNodeMutation,
  ReorderAssetNodeMutation,
  AssetTreeRowFragment,
} from './operations.js'
import { messages } from './use-asset-tree.lang.js'

const operations = {
  fetchSubtree: FetchAssetFolderSubtreeQuery,
  add: AddAssetNodeMutation,
  move: MoveAssetNodeMutation,
  reorder: ReorderAssetNodeMutation,
  remove: DeleteAssetNodeMutation,
  rename: RenameAssetNodeMutation,
  subscription: AssetTreeChangedSubscription,
}

type AssetTreeRowRef = FragmentType<typeof AssetTreeRowFragment>

function maskRow<T extends AssetTreeRow>(row: T) {
  return makeFragmentData(row, AssetTreeRowFragment) as T extends {
    __typename?: 'AssetFolder'
  }
    ? Extract<AssetTreeRowRef, { __typename?: 'AssetFolder' }>
    : Extract<AssetTreeRowRef, { __typename?: 'AssetNode' }>
}

function buildOptimisticRow(fields: {
  rowId: string
  parentId: string | null
  slug: string
  slugPath: string | null
  orderIndex: string
  sortPath: string
  name: string
  nodeType: string
  assetId: string | null
}) {
  if (fields.nodeType === 'folder') {
    return maskRow({
      __typename: 'AssetFolder',
      rowId: fields.rowId,
      parentId: fields.parentId,
      slug: fields.slug,
      slugPath: fields.slugPath ?? fields.slug,
      orderIndex: fields.orderIndex,
      sortPath: fields.sortPath,
      name: fields.name,
      nodeType: 'folder',
    })
  }
  return maskRow({
    __typename: 'AssetNode',
    rowId: fields.rowId,
    parentId: fields.parentId,
    slug: fields.slug,
    slugPath: fields.slugPath ?? fields.slug,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath,
    name: fields.name,
    nodeType: 'asset',
    assetId: fields.assetId,
  })
}

export const assetTreeDescriptor = defineTreeDescriptor<
  typeof operations,
  AssetTreeRow,
  AssetTreeNode
>({
  operations,
  createDataSource: (nodes, rootId) => createAssetTreeDataSource(nodes, rootId),
  readSubtreeRows: (data) => {
    const nodes = data?.assetFolderSubtree?.nodes
    if (!nodes) return
    return nodes.filter(
      (n): n is NonNullable<typeof n> => n != null,
    ) as unknown as AssetTreeRow[]
  },
  writeSubtreeRows: (data, rows) => {
    if (!data.assetFolderSubtree) return data
    return {
      ...data,
      assetFolderSubtree: {
        ...data.assetFolderSubtree,
        nodes: rows as unknown as typeof data.assetFolderSubtree.nodes,
      },
    }
  },
  readChange: (data) => {
    const change = data?.assetTreeChanged
    if (!change) return null
    if (change.event === 'delete') {
      return { event: change.event, id: change.id, row: null }
    }
    const row = (change.row ?? null) as unknown as AssetTreeRow | null
    if (row?.nodeType === 'asset') return null
    return { event: change.event, id: change.id, row }
  },
  buildAddVariables: (input) => ({
    parentId: input.parentId,
    slug: input.slug,
    orderIndex: input.orderIndex,
    name: input.name,
    assetId: input.documentId,
    nodeType: input.nodeType === 'folder' ? 'folder' : 'asset',
  }),
  buildAddOptimistic: (fields) => ({
    addAssetNode: {
      __typename: 'AddAssetNodePayload',
      result: buildOptimisticRow({ ...fields, assetId: fields.documentId }),
    },
  }),
  readAddedRow: (data) =>
    (data?.addAssetNode?.result ?? null) as unknown as AssetTreeRow | null,
  buildMoveVariables: (nodeId, newParentId, newOrderIndex) => ({
    nodeId,
    newParentId,
    newOrderIndex,
  }),
  buildMoveOptimistic: (fields) => ({
    moveAssetNode: {
      __typename: 'MoveAssetNodePayload',
      result: buildOptimisticRow({ ...fields, assetId: fields.documentId }),
    },
  }),
  buildReorderVariables: (nodeId, newOrderIndex) => ({
    nodeId,
    newOrderIndex,
  }),
  buildDeleteVariables: (nodeId) => ({ nodeId }),
  buildDeleteOptimistic: (nodeId) => ({
    deleteAssetNode: {
      __typename: 'DeleteAssetNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: (nodeId, name) => ({ rowId: nodeId, name }),
  buildRenameOptimistic: (row, name) => ({
    renameAssetNodeName: {
      __typename: 'RenameAssetNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
})
