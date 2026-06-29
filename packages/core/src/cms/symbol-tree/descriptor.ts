import type { SymbolTreeRowFragment as SymbolTreeRow } from '#gql/graphql.js'

import { type TreeDescriptor } from '#cms/tree-core'
import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'

import {
  createSymbolTreeDataSource,
  type SymbolTreeNode,
} from './data-source.js'
import {
  AddSymbolNodeMutation,
  DeleteSymbolNodeMutation,
  FetchSymbolSubtreeQuery,
  MoveSymbolNodeMutation,
  RenameSymbolNodeMutation,
  ReorderSymbolNodeMutation,
  SymbolTreeChangedSubscription,
  SymbolTreeRowFragment,
} from './operations.js'
import { messages } from './use-symbol-tree.lang.js'

const operations = {
  fetchSubtree: FetchSymbolSubtreeQuery,
  add: AddSymbolNodeMutation,
  move: MoveSymbolNodeMutation,
  reorder: ReorderSymbolNodeMutation,
  remove: DeleteSymbolNodeMutation,
  rename: RenameSymbolNodeMutation,
  subscription: SymbolTreeChangedSubscription,
}

type SymbolTreeRowRef = FragmentType<typeof SymbolTreeRowFragment>

function maskRow<T extends SymbolTreeRow>(row: T) {
  return makeFragmentData(row, SymbolTreeRowFragment) as T extends {
    __typename?: 'SymbolFolder'
  }
    ? Extract<SymbolTreeRowRef, { __typename?: 'SymbolFolder' }>
    : Extract<SymbolTreeRowRef, { __typename?: 'Symbol' }>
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
  documentId: string | null
}) {
  if (fields.nodeType === 'folder') {
    return maskRow({
      __typename: 'SymbolFolder',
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
    __typename: 'Symbol',
    rowId: fields.rowId,
    parentId: fields.parentId,
    slug: fields.slug,
    slugPath: fields.slugPath ?? fields.slug,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath,
    name: fields.name,
    nodeType: 'symbol',
    documentId: fields.documentId,
  })
}

export const symbolTreeDescriptor: TreeDescriptor<
  typeof operations,
  SymbolTreeRow,
  SymbolTreeNode
> = {
  operations,
  createDataSource: (nodes, rootId) =>
    createSymbolTreeDataSource(nodes, rootId),
  readSubtreeRows: (data) => {
    const nodes = data?.fetchSymbolSubtree?.nodes
    if (!nodes) return
    return nodes.filter(
      (n): n is NonNullable<typeof n> => n != null,
    ) as unknown as SymbolTreeRow[]
  },
  writeSubtreeRows: (data, rows) => {
    if (!data.fetchSymbolSubtree) return data
    return {
      ...data,
      fetchSymbolSubtree: {
        ...data.fetchSymbolSubtree,
        nodes: rows as unknown as typeof data.fetchSymbolSubtree.nodes,
      },
    }
  },
  readChange: (data) => {
    const change = data?.symbolTreeChanged
    if (!change) return null
    return {
      event: change.event,
      id: change.id,
      row: (change.row ?? null) as unknown as SymbolTreeRow | null,
    }
  },
  buildAddVariables: (input) => ({
    parentId: input.parentId,
    slug: input.slug,
    orderIndex: input.orderIndex,
    name: input.name,
    documentId: input.documentId,
    nodeType: input.nodeType === 'folder' ? 'folder' : 'symbol',
  }),
  buildAddOptimistic: (fields) => ({
    addSymbolNode: {
      __typename: 'AddSymbolNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  readAddedRow: (data) =>
    (data?.addSymbolNode?.result ?? null) as unknown as SymbolTreeRow | null,
  buildMoveVariables: (nodeId, newParentId, newOrderIndex) => ({
    nodeId,
    newParentId,
    newOrderIndex,
  }),
  buildMoveOptimistic: (fields) => ({
    moveSymbolNode: {
      __typename: 'MoveSymbolNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildReorderVariables: (nodeId, newOrderIndex) => ({
    nodeId,
    newOrderIndex,
  }),
  buildDeleteVariables: (nodeId) => ({ nodeId }),
  buildDeleteOptimistic: (nodeId) => ({
    deleteSymbolNode: {
      __typename: 'DeleteSymbolNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: (nodeId, name) => ({ rowId: nodeId, name }),
  buildRenameOptimistic: (row, name) => ({
    renameSymbolNodeName: {
      __typename: 'RenameSymbolNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
}
