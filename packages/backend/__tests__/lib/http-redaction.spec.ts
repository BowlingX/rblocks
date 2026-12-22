import { type IncomingMessage } from 'node:http'
import { expect, test } from 'vitest'

import { HTTP_REDACTION } from '#observability/http-redaction.js'

const pathOf = (url: string) =>
  HTTP_REDACTION.startIncomingSpanHook({ url } as IncomingMessage)

test('traces name no password reset token', () => {
  expect(
    pathOf('/api/auth/reset-password/s3cret?callbackURL=%2Feditor'),
  ).toEqual({ 'url.path': '/api/auth/reset-password/REDACTED' })
  expect(pathOf('/api/graphql')).toEqual({})
  expect(HTTP_REDACTION.redactedQueryParamsServer).toEqual(
    expect.arrayContaining(['token', 'code', 'sig']),
  )
})
