'use client'

import { createContext, use, useMemo } from 'react'

import { useParams, useSearchParams } from 'react-router'

import {
  type TreeNodeMeta,
  useTreeNodeMeta,
} from '#app/document-session/use-tree-node-meta.js'
import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import { parseWorkspaceSplat } from '#app/routes/editor/workspace-splat.js'

export interface PreviewTargetState {
  /** Document id of the previewed (deepest) document. */
  documentId: string | null
  variantId: string | null
  isNested: boolean
  isTemplate: boolean
  loading: boolean
}

function nestedTarget(
  stack: string[],
  search: URLSearchParams,
): PreviewTargetState | null {
  const documentId = stack.at(-1) ?? null
  if (!documentId) return null
  return {
    documentId,
    variantId: search.get('sv') ?? documentId,
    isNested: true,
    isTemplate: false,
    loading: false,
  }
}

function rootTarget(
  meta: TreeNodeMeta | null,
  loading: boolean,
  search: URLSearchParams,
  isTemplate: boolean,
): PreviewTargetState {
  return {
    documentId: meta?.documentId ?? null,
    variantId: search.get('v'),
    isNested: false,
    isTemplate,
    loading,
  }
}

function useRootMeta(target: ReturnType<typeof useWorkspaceTarget>) {
  const treeRowId = target ? target.treeRowId : null
  const kind = target ? target.kind : null
  return useTreeNodeMeta(treeRowId, kind)
}

export const PreviewTargetContext = createContext<PreviewTargetState | null>(
  null,
)

/** Computed once by `PreviewShellProvider`; consumers read the context. */
export function useComputedPreviewTarget(): PreviewTargetState {
  const target = useWorkspaceTarget()
  const params = useParams()
  const [search] = useSearchParams()
  const splat = params['*']

  const stack = useMemo(() => parseWorkspaceSplat(splat).stack, [splat])
  const { meta, loading } = useRootMeta(target)

  const resolved =
    nestedTarget(stack, search) ??
    rootTarget(meta, loading, search, target?.kind === 'template')
  return useMemo<PreviewTargetState>(
    () => ({
      documentId: resolved.documentId,
      variantId: resolved.variantId,
      isNested: resolved.isNested,
      isTemplate: resolved.isTemplate,
      loading: resolved.loading,
    }),
    [
      resolved.documentId,
      resolved.variantId,
      resolved.isNested,
      resolved.isTemplate,
      resolved.loading,
    ],
  )
}

export function usePreviewTarget(): PreviewTargetState {
  const value = use(PreviewTargetContext)
  if (!value) {
    throw new Error(
      'usePreviewTarget must be used within a PreviewShellProvider',
    )
  }
  return value
}
