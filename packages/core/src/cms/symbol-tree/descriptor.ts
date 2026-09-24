import type { SymbolTreeRowFragment as SymbolTreeRow } from '#gql/graphql.js'

import {
  deleteVariables,
  moveVariables,
  type OptimisticRowFields,
  renameVariables,
  reorderVariables,
  rowSlugPath,
  type CommandTreeDescriptor,
  treeRowBase,
} from '#cms/tree-core'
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
  DuplicateSymbolNodeMutation,
  UpdateSymbolNodeMutation,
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

function buildOptimisticRow(fields: OptimisticRowFields) {
  if (fields.nodeType === 'folder') {
    return maskRow({
      __typename: 'SymbolFolder',
      ...treeRowBase(fields),
      slugPath: rowSlugPath(fields),
      nodeType: 'folder',
    })
  }
  return maskRow({
    __typename: 'Symbol',
    ...treeRowBase(fields),
    slugPath: rowSlugPath(fields),
    nodeType: 'symbol',
    documentId: fields.documentId,
  })
}

export const symbolTreeDescriptor: CommandTreeDescriptor<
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
  buildMoveVariables: moveVariables,
  buildMoveOptimistic: (fields) => ({
    moveSymbolNode: {
      __typename: 'MoveSymbolNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildReorderVariables: reorderVariables,
  buildDeleteVariables: deleteVariables,
  buildDeleteOptimistic: (nodeId) => ({
    deleteSymbolNode: {
      __typename: 'DeleteSymbolNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: renameVariables,
  buildRenameOptimistic: (row, name) => ({
    renameSymbolNodeName: {
      __typename: 'RenameSymbolNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
  commands: {
    update: UpdateSymbolNodeMutation,
    duplicate: DuplicateSymbolNodeMutation,
    readDuplicatedRow: (data) =>
      (data?.duplicateSymbolNode?.result ??
        null) as unknown as SymbolTreeRow | null,
  },
}
