import { ErrorCode } from '#errors'

import { hasGraphQLErrorCode } from './has-graphql-error-code.js'

export class SlugConflictError extends Error {
  constructor(
    public readonly slug: string,
    message?: string,
  ) {
    super(message ?? `A node with slug "${slug}" already exists at this level.`)
    this.name = 'SlugConflictError'
  }
}

export function isSlugConflict(error: unknown) {
  return (
    error instanceof SlugConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.SlugConflict)
  )
}
