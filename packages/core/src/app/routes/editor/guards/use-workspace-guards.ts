'use client'

import type { DocumentTargetState, WorkspaceKind } from '#app/document-session'

import { useDocumentContentRestoredGuard } from './use-document-content-restored-guard.js'
import { useTreeNodeExistsGuard } from './use-tree-node-exists-guard.js'
import { useVariantSearchParam } from './use-variant-search-param.js'

/**
 * The route's reactions to the document target: leaves a missing or removed
 * node for the start, keeps the `v` search param on the variant that opened,
 * toasts a restore, and hands a failed node query to the route error boundary.
 */
export function useWorkspaceGuards(
  { status, target, error, removed }: DocumentTargetState,
  kind: WorkspaceKind | null,
  requestedVariantId: string | null,
) {
  const openTarget = status === 'open' ? target : null
  useTreeNodeExistsGuard(kind, removed || status === 'missing')
  useVariantSearchParam(openTarget, requestedVariantId)
  useDocumentContentRestoredGuard(openTarget)
  if (status === 'error') throw error
}
