import { CombinedGraphQLErrors } from '@apollo/client'

import { type ErrorCode, getErrorCode } from './codes.js'

export function extractErrorCode(error: unknown): ErrorCode | null {
  if (!CombinedGraphQLErrors.is(error)) return null
  for (const e of error.errors) {
    const code = getErrorCode(e)
    if (code) return code
  }
  return null
}
