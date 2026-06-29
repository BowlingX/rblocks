import type { ErrorCode } from '#errors'

import { extractErrorCode } from '#errors/extract-error-code.js'

export function hasGraphQLErrorCode(error: unknown, code: ErrorCode): boolean {
  return extractErrorCode(error) === code
}
