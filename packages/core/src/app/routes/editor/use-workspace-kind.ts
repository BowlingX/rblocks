'use client'

import { useMatch } from 'react-router'

export type WorkspaceKind = 'document' | 'symbol' | 'template'

export interface WorkspaceTarget {
  treeRowId: string
  kind: WorkspaceKind
}

export const WORKSPACE_BASE_SEGMENT: Record<WorkspaceKind, string> = {
  document: 'documents',
  symbol: 'symbols',
  template: 'templates',
}

export function workspaceBasePath(kind: WorkspaceKind, treeRowId: string) {
  return `/${WORKSPACE_BASE_SEGMENT[kind]}/${treeRowId}`
}

/**
 * Resolves the active editor target (tree row id + kind) from the URL. All
 * three kinds open the same editor; only the resolver and the inspector tabs
 * branch on `kind`.
 */
export function useWorkspaceTarget(): WorkspaceTarget | null {
  const documentMatch = useMatch('/documents/:documentTreeId/*')
  const symbolMatch = useMatch('/symbols/:symbolTreeId/*')
  const templateMatch = useMatch('/templates/:templateTreeId/*')

  const documentTreeId = documentMatch?.params['documentTreeId']
  if (documentTreeId) return { treeRowId: documentTreeId, kind: 'document' }

  const symbolTreeId = symbolMatch?.params['symbolTreeId']
  if (symbolTreeId) return { treeRowId: symbolTreeId, kind: 'symbol' }

  const templateTreeId = templateMatch?.params['templateTreeId']
  if (templateTreeId) return { treeRowId: templateTreeId, kind: 'template' }

  return null
}

export function useWorkspaceKind(): WorkspaceKind | null {
  return useWorkspaceTarget()?.kind ?? null
}
