import {
  FolderNameConflictError,
  isFolderNameConflict,
} from './folder-errors.js'

export function throwFolderCreateError(error: unknown, name: string): never {
  if (isFolderNameConflict(error)) {
    throw new FolderNameConflictError(name)
  }
  throw error
}

export function requireCreatedRowId(
  result: { rowId?: string } | null | undefined,
  mutationName: string,
): string {
  const rowId = result?.rowId
  if (!rowId) throw new Error(`${mutationName} returned no result`)
  return rowId
}
