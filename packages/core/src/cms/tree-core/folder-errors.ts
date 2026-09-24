import { ErrorCode } from '#errors'

import { hasGraphQLErrorCode } from './has-graphql-error-code.js'
import { isSlugConflict } from './slug-errors.js'

export class FolderNameConflictError extends Error {
  constructor(public readonly folderName: string) {
    super(`A folder named "${folderName}" already exists at this level.`)
    this.name = 'FolderNameConflictError'
  }
}

/** Folder slugs follow their names, so a slug conflict on a folder is a name conflict too. */
export function isFolderNameConflict(error: unknown) {
  return (
    error instanceof FolderNameConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict) ||
    isSlugConflict(error)
  )
}
