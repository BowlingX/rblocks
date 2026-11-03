'use client'

import { useMemo, useState } from 'react'

import { useDocumentVariants } from '#cms/document-variants/use-document-variants.js'
import { useLiveDocumentVariants } from '#cms/document-variants/use-live-document-variants.js'

import {
  type DocumentTarget,
  type WorkspaceKind,
  resolveVariantId,
} from './document-target.js'
import { useNodeRemoved } from './use-node-removed.js'
import { useTreeNodeMeta } from './use-tree-node-meta.js'

export interface DocumentTargetRequest {
  treeRowId: string | null
  kind: WorkspaceKind | null
  /** Variant to open; null, or an id the document does not have, opens the node's default variant. */
  variantId: string | null
}

export type DocumentTargetStatus =
  | 'idle'
  | 'loading'
  | 'open'
  | 'missing'
  | 'error'

export interface DocumentTargetState {
  /**
   * `idle` without a request, `loading` until the node and its variant
   * resolve, `open` once `target` is the requested node, `missing` when the
   * node does not exist, `error` when its query failed with no target to hold.
   */
  status: DocumentTargetStatus
  /**
   * The target to open; its variant id names the collaboration room. Holds the
   * previous target while a newly requested node loads, and the open one
   * through a failed query of its own node.
   */
  target: DocumentTarget | null
  /** Why the node query failed. */
  error: Error | undefined
  /** The requested node was deleted live, itself or with an ancestor. */
  removed: boolean
}

interface ResolvedTarget {
  current: DocumentTarget | null
  documentId: string | null
  loading: boolean
  error: Error | undefined
}

function useResolvedTarget({
  treeRowId,
  kind,
  variantId,
}: DocumentTargetRequest): ResolvedTarget {
  const { meta, loading, error } = useTreeNodeMeta(treeRowId, kind)
  const documentId = meta?.documentId ?? null
  useLiveDocumentVariants(documentId)
  const variants = useDocumentVariants(documentId, variantId)
  const resolvedVariantId = resolveVariantId({
    documentId,
    variantId,
    defaultVariantIdFromDb: meta?.defaultVariantIdFromDb ?? null,
    variants: variants.variants,
    activeVariant: variants.activeVariant,
    loading: variants.loading,
  })
  const current = useMemo(
    () =>
      treeRowId && kind && documentId && resolvedVariantId
        ? { treeRowId, kind, documentId, variantId: resolvedVariantId }
        : null,
    [treeRowId, kind, documentId, resolvedVariantId],
  )
  return { current, documentId, loading, error }
}

function useHeldTarget(
  { current, loading, error }: ResolvedTarget,
  { treeRowId, kind }: DocumentTargetRequest,
) {
  const [held, setHeld] = useState<DocumentTarget | null>(null)
  const holds = error
    ? held?.treeRowId === treeRowId && held?.kind === kind
    : loading
  const target = current ?? (holds ? held : null)
  if (target !== held) setHeld(target)
  return target
}

function statusOf(
  { treeRowId, kind }: DocumentTargetRequest,
  { current, documentId, loading, error }: ResolvedTarget,
  target: DocumentTarget | null,
): DocumentTargetStatus {
  if (!treeRowId || !kind) return 'idle'
  if (current) return 'open'
  if (error) return target ? 'open' : 'error'
  return loading || documentId ? 'loading' : 'missing'
}

/**
 * Resolves a tree node and variant request to the target to open, without the
 * router: keeps the node's variants live, holds the open target through
 * reloads and failed queries of its own node, and reports a live delete.
 */
export function useDocumentTarget(
  request: DocumentTargetRequest,
): DocumentTargetState {
  const resolved = useResolvedTarget(request)
  const target = useHeldTarget(resolved, request)
  const removed = useNodeRemoved(request.treeRowId, request.kind)
  return {
    status: statusOf(request, resolved, target),
    target,
    error: resolved.error,
    removed,
  }
}
