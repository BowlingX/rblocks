export type WorkspaceKind = 'document' | 'symbol' | 'template'

export interface WorkspaceTarget {
  treeRowId: string
  kind: WorkspaceKind
}

export interface DocumentTarget extends WorkspaceTarget {
  documentId: string
  variantId: string
}

export const WORKSPACE_BASE_SEGMENT: Record<WorkspaceKind, string> = {
  document: 'documents',
  symbol: 'symbols',
  template: 'templates',
}

export function workspaceBasePath(kind: WorkspaceKind, treeRowId: string) {
  return `/${WORKSPACE_BASE_SEGMENT[kind]}/${treeRowId}`
}
