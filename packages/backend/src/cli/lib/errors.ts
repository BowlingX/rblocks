import type { GraphQLFormattedError } from 'postgraphile/graphql'

import { ConflictError, UsageError } from '@rblocks/cli-kit'
import { ErrorCode, getErrorCode } from '@rblocks/core/errors'

interface FieldError {
  path: string
  message: string
}

/** Codes that mean "the thing you asked for already exists", which the CLI reports as a conflict. */
const CONFLICT_CODES = new Set<ErrorCode>([
  ErrorCode.SlugConflict,
  ErrorCode.UserExists,
  ErrorCode.FolderNameConflict,
  ErrorCode.PublishedUrlConflict,
])

function fieldErrorsOf(error: GraphQLFormattedError) {
  const list = error.extensions?.['fieldErrors']
  if (!Array.isArray(list)) return []
  return (list as FieldError[]).map(
    (field) => `${field.path}: ${field.message}`,
  )
}

/** Maps the shared error catalogue onto the CLI exit codes. */
export function asCliError(errors: readonly GraphQLFormattedError[]): Error {
  const [error] = errors
  if (!error) return new Error('The server returned no data')

  const code = getErrorCode(error)
  if (code && CONFLICT_CODES.has(code)) {
    return new ConflictError(error.message)
  }
  if (code === ErrorCode.InvalidInput) {
    return new UsageError(fieldErrorsOf(error).join('\n') || error.message)
  }
  return new Error(errors.map((each) => each.message).join('\n'))
}
