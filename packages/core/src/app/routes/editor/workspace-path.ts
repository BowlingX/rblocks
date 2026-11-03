import type { WorkspaceKind } from '#app/document-session/document-target.js'

export type {
  DocumentTarget,
  WorkspaceKind,
  WorkspaceTarget,
} from '#app/document-session/document-target.js'

export const WORKSPACE_BASE_SEGMENT: Record<WorkspaceKind, string> = {
  document: 'documents',
  symbol: 'symbols',
  template: 'templates',
}

export function workspaceBasePath(kind: WorkspaceKind, treeRowId: string) {
  return `/${WORKSPACE_BASE_SEGMENT[kind]}/${treeRowId}`
}
