'use client'

import { useMemo } from 'react'

import type {
  DocumentTarget,
  WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'

import { useDocumentVariants } from '#cms/document-variants'

import { documentTarget, resolveVariantId } from './document-target.js'
import { useTreeNodeMeta } from './use-tree-node-meta.js'

export interface DocumentTargetRequest {
  treeRowId: string | null
  kind: WorkspaceKind | null
  /** Variant to open; null, or an id the document does not have, opens the node's default variant. */
  variantId: string | null
}

export interface DocumentTargetState {
  /** The resolved target; its variant id names the collaboration room. Null until node and variants resolve. */
  target: DocumentTarget | null
  /** Document of the tree node; null while loading and for a missing node. */
  documentId: string | null
  loading: boolean
  /** The node query failed; the node is then unknown, never missing. */
  error: Error | undefined
}

/** Resolves a tree node and variant request to the document and variant to open, without the router. */
export function useDocumentTarget({
  treeRowId,
  kind,
  variantId,
}: DocumentTargetRequest): DocumentTargetState {
  const { meta, loading, error } = useTreeNodeMeta(treeRowId, kind)
  const documentId = meta?.documentId ?? null
  const variants = useDocumentVariants(documentId, variantId)
  const resolvedVariantId = resolveVariantId({
    documentId,
    variantId,
    defaultVariantIdFromDb: meta?.defaultVariantIdFromDb ?? null,
    variants: variants.variants,
    activeVariant: variants.activeVariant,
    loading: variants.loading,
  })
  const target = useMemo(
    () =>
      documentTarget({
        treeRowId,
        kind,
        documentId,
        variantId: resolvedVariantId,
      }),
    [treeRowId, kind, documentId, resolvedVariantId],
  )
  return { target, documentId, loading, error }
}
