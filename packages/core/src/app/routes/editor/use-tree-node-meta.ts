import { useQuery } from '@apollo/client/react'

import {
  DocumentTreeRowFragment,
  FetchDocumentTreeNodeQuery,
} from '#cms/document-tree'
import {
  FetchSymbolTreeNodeQuery,
  SymbolTreeRowFragment,
} from '#cms/symbol-tree'
import {
  FetchTemplateTreeNodeQuery,
  TemplateTreeRowFragment,
} from '#cms/template-tree'
import { useFragment } from '#gql/fragment-masking.js'

import { type WorkspaceKind } from './use-workspace-kind.js'

export interface TreeNodeMeta {
  documentId: string | null
  /** The default variant for this node, as resolved by the server. */
  defaultVariantIdFromDb: string | null
}

interface MetaResult {
  meta: TreeNodeMeta | null
  loading: boolean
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

function useDocumentNodeMeta(
  rowId: string | null,
  active: boolean,
): MetaResult {
  const skip = !active || !rowId
  const { data, loading } = useQuery(FetchDocumentTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip,
  })
  const node = data?.documentTrees?.nodes?.[0]
  const row = useFragment(DocumentTreeRowFragment, node)
  return { meta: skip ? null : nodeMeta(row, node, 'PageNode'), loading }
}

function useSymbolNodeMeta(rowId: string | null, active: boolean): MetaResult {
  const skip = !active || !rowId
  const { data, loading } = useQuery(FetchSymbolTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip,
  })
  const node = data?.symbolTrees?.nodes?.[0]
  const row = useFragment(SymbolTreeRowFragment, node)
  return { meta: skip ? null : nodeMeta(row, node, 'Symbol'), loading }
}

function useTemplateNodeMeta(
  rowId: string | null,
  active: boolean,
): MetaResult {
  const skip = !active || !rowId
  const { data, loading } = useQuery(FetchTemplateTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip,
  })
  const node = data?.templateTrees?.nodes?.[0]
  const row = useFragment(TemplateTreeRowFragment, node)
  return { meta: skip ? null : nodeMeta(row, node, 'Template'), loading }
}

export function useTreeNodeMeta(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
): MetaResult {
  const documentMeta = useDocumentNodeMeta(treeRowId, kind === 'document')
  const symbolMeta = useSymbolNodeMeta(treeRowId, kind === 'symbol')
  const templateMeta = useTemplateNodeMeta(treeRowId, kind === 'template')

  if (kind === 'symbol') return symbolMeta
  if (kind === 'template') return templateMeta
  return documentMeta
}
