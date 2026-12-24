import { ErrorCode } from '#errors'

import { hasGraphQLErrorCode } from './has-graphql-error-code.js'

export function isSlugConflict(error: unknown) {
  return hasGraphQLErrorCode(error, ErrorCode.SlugConflict)
}
