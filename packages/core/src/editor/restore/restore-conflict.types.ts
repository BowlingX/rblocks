import type { OrphanedDocumentRow } from '#cms/restore'

export type RestoreConflictKind = 'parent' | 'slug' | 'error'

export interface RestoreConflict {
  row: OrphanedDocumentRow
  kind: RestoreConflictKind
  /** Localized, error-code-resolved message (see `useErrorMessage`), surfaced via `extraErrors`. */
  message: string
}

export interface ResolveOptions {
  targetParentId?: string
  restoreToRoot?: boolean
  newSlug?: string
}

export type RestoreOutcome =
  | { status: 'resolved' }
  | { status: 'conflict'; kind: RestoreConflictKind; message: string }

export type ResolveFn = (opts: ResolveOptions) => Promise<RestoreOutcome>
