import { CombinedGraphQLErrors } from '@apollo/client'

import { type ErrorCode, getErrorCode } from './codes.js'

/** The `detail` extension of the first GraphQL error with `code`, e.g. the conflicts of a taken unique value. */
export function extractErrorDetail(error: unknown, code: ErrorCode) {
  if (!CombinedGraphQLErrors.is(error)) return
  return error.errors.find((e) => getErrorCode(e) === code)?.extensions?.[
    'detail'
  ]
}

export function extractErrorCode(error: unknown): ErrorCode | null {
  if (!CombinedGraphQLErrors.is(error)) return null
  for (const e of error.errors) {
    const code = getErrorCode(e)
    if (code) return code
  }
  return null
}
