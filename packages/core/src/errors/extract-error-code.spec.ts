import { CombinedGraphQLErrors } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { ErrorCode } from './codes.js'
import { extractErrorCode } from './extract-error-code.js'

function combined(
  ...errors: { message: string; extensions?: Record<string, unknown> }[]
) {
  return new CombinedGraphQLErrors({ errors })
}

describe('extractErrorCode', () => {
  it('reads a known code from a CombinedGraphQLErrors', () => {
    const error = combined({
      message: 'conflict',
      extensions: { code: ErrorCode.SlugConflict },
    })
    expect(extractErrorCode(error)).toBe(ErrorCode.SlugConflict)
  })

  it('returns the first known code when several errors are combined', () => {
    const error = combined(
      { message: 'unknown', extensions: { code: 'NOPE' } },
      {
        message: 'missing parent',
        extensions: { code: ErrorCode.RestoreParentMissing },
      },
    )
    expect(extractErrorCode(error)).toBe(ErrorCode.RestoreParentMissing)
  })

  it('returns null when no error carries a known code', () => {
    const error = combined(
      { message: 'plain' },
      { message: 'unknown', extensions: { code: 'NOT_A_KNOWN_CODE' } },
    )
    expect(extractErrorCode(error)).toBeNull()
  })

  it('returns null for a plain Error', () => {
    expect(extractErrorCode(new Error('boom'))).toBeNull()
  })

  it('returns null for non-error values', () => {
    const missing: unknown = undefined
    expect(extractErrorCode('boom')).toBeNull()
    expect(extractErrorCode(null)).toBeNull()
    expect(extractErrorCode(missing)).toBeNull()
  })
})
