import type { OrphanedDocumentRow } from '#cms/restore'

export type RestoreConflictKind = 'parent' | 'slug' | 'name'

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
  newName?: string
}

export type RestoreOutcome =
  | { status: 'resolved' }
  | { status: 'failed'; message: string }

export type ResolveFn = (opts: ResolveOptions) => Promise<RestoreOutcome>
