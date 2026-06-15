import { CombinedGraphQLErrors } from '@apollo/client'

import { type ErrorCode, getErrorCode } from '#errors'

export function hasGraphQLErrorCode(error: unknown, code: ErrorCode): boolean {
  if (!CombinedGraphQLErrors.is(error)) return false
  return error.errors.some((e) => getErrorCode(e) === code)
}
