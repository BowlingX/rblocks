import type { DocumentTreeRowFragment as DocumentTreeRow } from '#gql/graphql.js'

import { findNode, type TreeDescriptor, type TreeRows } from '#cms/tree-core'
import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'

import {
  createDocumentTreeDataSource,
  type DocumentTreeNode,
} from './data-source.js'
import {
  AddTreeNodeMutation,
  DeleteTreeNodeMutation,
  DocumentTreeChangedSubscription,
  DocumentTreeRowFragment,
  FetchSubtreeQuery,
  MoveTreeNodeMutation,
  RenameTreeNodeMutation,
  ReorderTreeNodeMutation,
} from './operations.js'
import { messages } from './use-document-tree.lang.js'

const operations = {
  fetchSubtree: FetchSubtreeQuery,
  add: AddTreeNodeMutation,
  move: MoveTreeNodeMutation,
  reorder: ReorderTreeNodeMutation,
  remove: DeleteTreeNodeMutation,
  rename: RenameTreeNodeMutation,
  subscription: DocumentTreeChangedSubscription,
}

type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

function maskRow<T extends DocumentTreeRow>(row: T) {
  return makeFragmentData(row, DocumentTreeRowFragment) as T extends {
    __typename?: 'DocumentFolder'
  }
    ? Extract<DocumentTreeRowRef, { __typename?: 'DocumentFolder' }>
    : Extract<DocumentTreeRowRef, { __typename?: 'PageNode' }>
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
  type: string | null
  documentId: string | null
}) {
  if (fields.nodeType === 'folder') {
    return maskRow({
      __typename: 'DocumentFolder',
      rowId: fields.rowId,
      parentId: fields.parentId,
      slug: fields.slug,
      orderIndex: fields.orderIndex,
      sortPath: fields.sortPath,
      name: fields.name,
      nodeType: 'folder',
    })
  }
  return maskRow({
    __typename: 'PageNode',
    rowId: fields.rowId,
    parentId: fields.parentId,
    slug: fields.slug,
    slugPath: fields.slugPath,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath,
    name: fields.name,
    type: fields.type,
    documentId: fields.documentId,
    nodeType: 'document',
  })
}

function computeOptimisticSlugPath(
  nodes: TreeRows,
  parentId: string | null,
  slug: string,
) {
  const parts: string[] = []
  let cursor: string | null = parentId
  while (cursor) {
    const node = findNode(nodes, cursor)
    if (!node) break
    if (node.__typename === 'PageNode' && node.slug) {
      parts.unshift(node.slug)
    }
    cursor = node.parentId ?? null
  }
  parts.push(slug)
  return parts.join('/')
}

export const documentTreeDescriptor: TreeDescriptor<
  typeof operations,
  DocumentTreeRow,
  DocumentTreeNode
> = {
  operations,
  createDataSource: (nodes, rootId) =>
    createDocumentTreeDataSource(nodes, rootId),
  readSubtreeRows: (data) => {
    const nodes = data?.fetchSubtree?.nodes
    if (!nodes) return
    return nodes.filter(
      (n): n is NonNullable<typeof n> => n != null,
    ) as unknown as DocumentTreeRow[]
  },
  writeSubtreeRows: (data, rows) => {
    if (!data.fetchSubtree) return data
    return {
      ...data,
      fetchSubtree: {
        ...data.fetchSubtree,
        nodes: rows as unknown as typeof data.fetchSubtree.nodes,
      },
    }
  },
  readChange: (data) => {
    const change = data?.documentTreeChanged
    if (!change) return null
    return {
      event: change.event,
      id: change.id,
      row: (change.row ?? null) as unknown as DocumentTreeRow | null,
    }
  },
  computeOptimisticSlugPath,
  buildAddVariables: (input) => ({
    parentId: input.parentId,
    slug: input.slug,
    orderIndex: input.orderIndex,
    name: input.name,
    type: input.type,
    documentId: input.documentId,
    nodeType: input.nodeType === 'folder' ? 'folder' : 'document',
  }),
  buildAddOptimistic: (fields) => ({
    addTreeNode: {
      __typename: 'AddTreeNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  readAddedRow: (data) =>
    (data?.addTreeNode?.result ?? null) as unknown as DocumentTreeRow | null,
  buildMoveVariables: (nodeId, newParentId, newOrderIndex) => ({
    nodeId,
    newParentId,
    newOrderIndex,
  }),
  buildMoveOptimistic: (fields) => ({
    moveTreeNode: {
      __typename: 'MoveTreeNodePayload',
      result: buildOptimisticRow(fields),
    },
  }),
  buildReorderVariables: (nodeId, newOrderIndex) => ({
    nodeId,
    newOrderIndex,
  }),
  buildDeleteVariables: (nodeId) => ({ nodeId }),
  buildDeleteOptimistic: (nodeId) => ({
    deleteTreeNode: {
      __typename: 'DeleteTreeNodePayload',
      result: nodeId,
    },
  }),
  buildRenameVariables: (nodeId, name) => ({ rowId: nodeId, name }),
  buildRenameOptimistic: (row, name) => ({
    renameTreeNodeName: {
      __typename: 'RenameTreeNodeNamePayload',
      result: maskRow({ ...row, name }),
    },
  }),
  messages,
}
