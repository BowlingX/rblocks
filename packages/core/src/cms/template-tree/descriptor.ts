import type { TemplateTreeRowFragment as TemplateTreeRow } from '#gql/graphql.js'

import { type TreeDescriptor } from '#cms/tree-core'
import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'

import {
  createTemplateTreeDataSource,
  type TemplateTreeNode,
} from './data-source.js'
import {
  AddTemplateNodeMutation,
  DeleteTemplateNodeMutation,
  FetchTemplateSubtreeQuery,
  MoveTemplateNodeMutation,
  RenameTemplateNodeMutation,
  ReorderTemplateNodeMutation,
  TemplateTreeChangedSubscription,
  TemplateTreeRowFragment,
} from './operations.js'
import { messages } from './use-template-tree.lang.js'

const operations = {
  fetchSubtree: FetchTemplateSubtreeQuery,
  add: AddTemplateNodeMutation,
  move: MoveTemplateNodeMutation,
  reorder: ReorderTemplateNodeMutation,
  remove: DeleteTemplateNodeMutation,
  rename: RenameTemplateNodeMutation,
  subscription: TemplateTreeChangedSubscription,
}

type TemplateTreeRowRef = FragmentType<typeof TemplateTreeRowFragment>

function maskRow<T extends TemplateTreeRow>(row: T) {
  return makeFragmentData(row, TemplateTreeRowFragment) as T extends {
    __typename?: 'TemplateFolder'
  }
    ? Extract<TemplateTreeRowRef, { __typename?: 'TemplateFolder' }>
    : Extract<TemplateTreeRowRef, { __typename?: 'Template' }>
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
      __typename: 'TemplateFolder',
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
    __typename: 'Template',
    rowId: fields.rowId,
    parentId: fields.parentId,
    slug: fields.slug,
    slugPath: fields.slugPath ?? fields.slug,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath,
    name: fields.name,
    nodeType: 'template',
    documentId: fields.documentId,
  })
}

export const templateTreeDescriptor: TreeDescriptor<
  typeof operations,
  TemplateTreeRow,
  TemplateTreeNode
> = {
  operations,
  createDataSource: (nodes, rootId) =>
    createTemplateTreeDataSource(nodes, rootId),
  readSubtreeRows: (data) => {
    const nodes = data?.fetchTemplateSubtree?.nodes
    if (!nodes) return
    return nodes.filter(
      (n): n is NonNullable<typeof n> => n != null,
    ) as unknown as TemplateTreeRow[]
  },
  writeSubtreeRows: (data, rows) => {
    if (!data.fetchTemplateSubtree) return data
    return {
      ...data,
      fetchTemplateSubtree: {
        ...data.fetchTemplateSubtree,
        nodes: rows as unknown as typeof data.fetchTemplateSubtree.nodes,
      },
    }
  },
  readChange: (data) => {
    const change = data?.templateTreeChanged
    if (!change) return null
    return {
      event: change.event,
      id: change.id,
      row: (change.row ?? null) as unknown as TemplateTreeRow | null,
    }
  },
  buildAddVariables: (input) => ({
    parentId: input.parentId,
    slug: input.slug,
    orderIndex: input.orderIndex,
    name: input.name,
    documentId: input.documentId,
    nodeType: input.nodeType === 'folder' ? 'folder' : 'template',
  }),
  buildAddOptimistic: (fields) => ({
    addTemplateNode: {
      __typename: 'AddTemplateNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  readAddedRow: (data) =>
    (data?.addTemplateNode?.result ??
      null) as unknown as TemplateTreeRow | null,
  buildMoveVariables: (nodeId, newParentId, newOrderIndex) => ({
    nodeId,
    newParentId,
    newOrderIndex,
  }),
  buildMoveOptimistic: (fields) => ({
    moveTemplateNode: {
      __typename: 'MoveTemplateNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildReorderVariables: (nodeId, newOrderIndex) => ({
    nodeId,
    newOrderIndex,
  }),
  buildDeleteVariables: (nodeId) => ({ nodeId }),
  buildDeleteOptimistic: (nodeId) => ({
    deleteTemplateNode: {
      __typename: 'DeleteTemplateNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: (nodeId, name) => ({ rowId: nodeId, name }),
  buildRenameOptimistic: (row, name) => ({
    renameTemplateNodeName: {
      __typename: 'RenameTemplateNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
}
