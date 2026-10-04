import type { AssetTreeRowFragment as AssetTreeRow } from '#gql/graphql.js'

import {
  defineTreeDescriptor,
  deleteVariables,
  moveVariables,
  renameVariables,
  type OptimisticRowFields,
  reorderVariables,
  rowSlugPath,
  treeRowAccess,
  treeRowBase,
} from '#cms/tree-core'
import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'

import { createAssetTreeDataSource, type AssetTreeNode } from './data-source.js'
import {
  AddAssetNodeMutation,
  AddAssetFolderMutation,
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
  addFolder: AddAssetFolderMutation,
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

function buildOptimisticRow(fields: OptimisticRowFields) {
  if (fields.nodeType === 'folder') {
    return maskRow({
      __typename: 'AssetFolder',
      ...treeRowBase(fields),
      slugPath: rowSlugPath(fields),
      nodeType: 'folder',
    })
  }
  return maskRow({
    __typename: 'AssetNode',
    ...treeRowBase(fields),
    slugPath: rowSlugPath(fields),
    nodeType: 'asset',
    assetId: fields.documentId,
  })
}

export const assetTreeDescriptor = defineTreeDescriptor<
  typeof operations,
  AssetTreeRow,
  AssetTreeNode
>({
  operations,
  createDataSource: (nodes, rootId) => createAssetTreeDataSource(nodes, rootId),
  ...treeRowAccess<AssetTreeRow>(),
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
    created: {
      __typename: 'AddAssetNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildMoveVariables: moveVariables,
  buildMoveOptimistic: (fields) => ({
    moveAssetNode: {
      __typename: 'MoveAssetNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildReorderVariables: reorderVariables,
  buildDeleteVariables: deleteVariables,
  buildDeleteOptimistic: (nodeId) => ({
    deleteAssetNode: {
      __typename: 'DeleteAssetNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: renameVariables,
  buildRenameOptimistic: (row, name) => ({
    renameAssetNodeName: {
      __typename: 'RenameAssetNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
})
