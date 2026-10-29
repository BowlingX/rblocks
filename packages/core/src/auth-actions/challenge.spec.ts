import { expect, test } from 'vitest'

import { authChallenge } from './challenge.js'

test('quotes parameter values and leaves out the ones without a value', () => {
  expect(
    authChallenge('DPoP', {
      error: 'invalid_token',
      error_description: 'Token "abc" \\ expired ü',
      scope: undefined,
    }),
  ).toBe(
    String.raw`DPoP error="invalid_token", error_description="Token \"abc\" \\ expired  "`,
  )
})

test('is the bare scheme without parameters', () => {
  expect(authChallenge('Bearer', { error: undefined })).toBe('Bearer')
})
