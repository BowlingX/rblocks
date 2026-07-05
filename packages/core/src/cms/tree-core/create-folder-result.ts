import { ErrorCode } from '#errors'

import { FolderNameConflictError } from './folder-errors.js'
import { hasGraphQLErrorCode } from './has-graphql-error-code.js'

export function throwFolderCreateError(error: unknown, name: string): never {
  if (hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict)) {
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
