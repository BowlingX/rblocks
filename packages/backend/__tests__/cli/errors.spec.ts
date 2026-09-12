import { ConflictError, UsageError } from '@rblocks/cli-kit'
import { ErrorCode } from '@rblocks/core/errors'
import { describe, expect, test } from 'vitest'

import { asCliError } from '#cli/lib/errors.js'

const withCode = (code: string, message = 'boom') => [
  { message, extensions: { code } },
]

describe('asCliError', () => {
  test('reports an existing target as a conflict, whichever code says so', () => {
    expect(asCliError(withCode(ErrorCode.SlugConflict))).toBeInstanceOf(
      ConflictError,
    )
    expect(asCliError(withCode(ErrorCode.UserExists))).toBeInstanceOf(
      ConflictError,
    )
  })

  test('renders the field errors of a rejected input', () => {
    const error = asCliError([
      {
        message: 'Invalid input',
        extensions: {
          code: ErrorCode.InvalidInput,
          fieldErrors: [{ path: 'providerId', message: 'is reserved' }],
        },
      },
    ])
    expect(error).toBeInstanceOf(UsageError)
    expect(error.message).toBe('providerId: is reserved')
  })

  test('falls back to the message when a rejected input names no field', () => {
    expect(asCliError(withCode(ErrorCode.InvalidInput, 'nope')).message).toBe(
      'nope',
    )
  })

  test('joins unrecognised failures and leaves them at exit code 1', () => {
    const error = asCliError([{ message: 'one' }, { message: 'two' }])
    expect(error).not.toBeInstanceOf(ConflictError)
    expect(error).not.toBeInstanceOf(UsageError)
    expect(error.message).toBe('one\ntwo')
  })
})
