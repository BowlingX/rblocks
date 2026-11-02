import type {
  ResultOf,
  TypedDocumentNode,
} from '@graphql-typed-document-node/core'

import { useQuery } from '@apollo/client/react'

import {
  DocumentTreeRowFragment,
  FetchDocumentTreeNodeQuery,
} from '#cms/document-tree/operations.js'
import {
  FetchSymbolTreeNodeQuery,
  SymbolTreeRowFragment,
} from '#cms/symbol-tree/operations.js'
import {
  FetchTemplateTreeNodeQuery,
  TemplateTreeRowFragment,
} from '#cms/template-tree/operations.js'
import { useFragment as unmask } from '#gql/fragment-masking.js'

import type { WorkspaceKind } from './document-target.js'

export interface TreeNodeMeta {
  documentId: string | null
  /** The default variant for this node, as resolved by the server. */
  defaultVariantIdFromDb: string | null
}

interface MetaResult {
  meta: TreeNodeMeta | null
  loading: boolean
  /** The node query failed; `meta` is then unknown, never missing. */
  error: Error | undefined
}

interface MetaRow {
  __typename?: string
  documentId?: string | null
}

interface MetaNode {
  defaultVariant?: { rowId: string } | null
  [key: string]: unknown
}

export function nodeMeta(
  row: MetaRow | null | undefined,
  node: MetaNode | null | undefined,
  typename: 'PageNode' | 'Symbol' | 'Template',
): TreeNodeMeta | null {
  if (!row || !node || row.__typename !== typename) return null
  const documentId = row.documentId ?? null
  // A template's content lives in its baseline variant, whose id equals the document id.
  const defaultVariantIdFromDb =
    typename === 'Template' ? documentId : (node.defaultVariant?.rowId ?? null)
  return { documentId, defaultVariantIdFromDb }
}

type NodeData<TQuery> = ResultOf<TQuery> | undefined

function readDocumentMeta(data: NodeData<typeof FetchDocumentTreeNodeQuery>) {
  const node = data?.documentTrees?.nodes?.[0]
  return nodeMeta(unmask(DocumentTreeRowFragment, node), node, 'PageNode')
}

function readSymbolMeta(data: NodeData<typeof FetchSymbolTreeNodeQuery>) {
  const node = data?.symbolTrees?.nodes?.[0]
  return nodeMeta(unmask(SymbolTreeRowFragment, node), node, 'Symbol')
}

function readTemplateMeta(data: NodeData<typeof FetchTemplateTreeNodeQuery>) {
  const node = data?.templateTrees?.nodes?.[0]
  return nodeMeta(unmask(TemplateTreeRowFragment, node), node, 'Template')
}

function useNodeMeta<TData>(
  query: TypedDocumentNode<TData, { rowId: string }>,
  read: (data: TData | undefined) => TreeNodeMeta | null,
  rowId: string | null,
) {
  const { data, loading, error } = useQuery(query, {
    variables: { rowId: rowId ?? '' },
    skip: !rowId,
  })
  if (!rowId) return { meta: null, loading, error: undefined }
  return { meta: read(data), loading, error }
}

export function useTreeNodeMeta(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
): MetaResult {
  const documentMeta = useNodeMeta(
    FetchDocumentTreeNodeQuery,
    readDocumentMeta,
    kind === 'document' ? treeRowId : null,
  )
  const symbolMeta = useNodeMeta(
    FetchSymbolTreeNodeQuery,
    readSymbolMeta,
    kind === 'symbol' ? treeRowId : null,
  )
  const templateMeta = useNodeMeta(
    FetchTemplateTreeNodeQuery,
    readTemplateMeta,
    kind === 'template' ? treeRowId : null,
  )

  if (kind === 'symbol') return symbolMeta
  if (kind === 'template') return templateMeta
  return documentMeta
}
