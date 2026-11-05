import type { DocumentStatus } from '#protocol'

/** The document part of `document.status`: target, loading state and sync. */
export type SessionStatus = Omit<DocumentStatus, 'history'>

export const NO_HISTORY: DocumentStatus['history'] = {
  canUndo: false,
  canRedo: false,
}

/** What a document opened without a session reports: open, without target or room. */
export const IN_MEMORY_SESSION: SessionStatus = {
  status: 'open',
  target: null,
  removed: false,
  connection: null,
  sync: null,
}

/** What a route that threw reports in place of its document. */
export const FAILED_SESSION: SessionStatus = {
  status: 'error',
  target: null,
  removed: false,
  connection: null,
  sync: null,
}
