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

function useDocumentNodeMeta(
  rowId: string | null,
  active: boolean,
): MetaResult {
  const { data, loading } = useQuery(FetchDocumentTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip: !active || !rowId,
  })
  const node = data?.documentTrees?.nodes?.[0]
  const row = useFragment(DocumentTreeRowFragment, node)
  if (!active || !rowId || !row || !node || row.__typename !== 'PageNode') {
    return { meta: null, loading }
  }
  return {
    meta: {
      documentId: row.documentId ?? null,
      defaultVariantIdFromDb:
        node.__typename === 'PageNode'
          ? (node.defaultVariant?.rowId ?? null)
          : null,
    },
    loading,
  }
}

function useSymbolNodeMeta(rowId: string | null, active: boolean): MetaResult {
  const { data, loading } = useQuery(FetchSymbolTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip: !active || !rowId,
  })
  const node = data?.symbolTrees?.nodes?.[0]
  const row = useFragment(SymbolTreeRowFragment, node)
  if (!active || !rowId || !row || !node || row.__typename !== 'Symbol') {
    return { meta: null, loading }
  }
  return {
    meta: {
      documentId: row.documentId ?? null,
      defaultVariantIdFromDb:
        node.__typename === 'Symbol'
          ? (node.defaultVariant?.rowId ?? null)
          : null,
    },
    loading,
  }
}

function useTemplateNodeMeta(
  rowId: string | null,
  active: boolean,
): MetaResult {
  const { data, loading } = useQuery(FetchTemplateTreeNodeQuery, {
    variables: { rowId: rowId ?? '' },
    skip: !active || !rowId,
  })
  const node = data?.templateTrees?.nodes?.[0]
  const row = useFragment(TemplateTreeRowFragment, node)
  if (!active || !rowId || !row || !node || row.__typename !== 'Template') {
    return { meta: null, loading }
  }
  // A template's content lives in the baseline variant whose id equals its
  // document id, so the room can be keyed by the document id directly.
  const documentId = row.documentId ?? null
  return {
    meta: { documentId, defaultVariantIdFromDb: documentId },
    loading,
  }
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
