import { useState } from 'react'

import type { DocumentTarget, WorkspaceKind } from './workspace-path.js'

interface NodeQueryState {
  treeRowId: string | null
  kind: WorkspaceKind | null
  loading: boolean
  error: Error | undefined
}

/** The open target survives a reload and a failed query of its own node; any other failure with nothing to show reaches the route error boundary. */
export function useHeldTarget(
  current: DocumentTarget | null,
  { treeRowId, kind, loading, error }: NodeQueryState,
) {
  const [heldTarget, setHeldTarget] = useState<DocumentTarget | null>(null)
  const holds = error
    ? heldTarget?.treeRowId === treeRowId && heldTarget?.kind === kind
    : loading
  const target = current ?? (holds ? heldTarget : null)
  if (error && !target) throw error
  if (target !== heldTarget) setHeldTarget(target)
  return target
}
