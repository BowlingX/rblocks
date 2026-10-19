import { errors } from 'jose'
import { describe, expect, test } from 'vitest'

import { PREVIEW_TOKEN_TYPE } from '#preview'

import { PreviewAccessError } from './access-error.js'
import { createPreviewAuthorizer } from './authorize.js'

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')
const token = `${encode({ alg: 'EdDSA', typ: PREVIEW_TOKEN_TYPE })}.${encode({})}.c2ln`

describe('createPreviewAuthorizer', () => {
  test.each([
    new TypeError('fetch failed'),
    new errors.JOSEError(
      'Expected 200 OK from the JSON Web Key Set HTTP response',
    ),
  ])(
    'reports an unavailable key set instead of expired access: %s',
    async (failure) => {
      const authorize = createPreviewAuthorizer({
        jwks: () => Promise.reject(failure),
        issuer: 'https://auth.test',
        siteUrl: 'https://site.test',
      })
      const error = await authorize(token).catch((reason: unknown) => reason)
      expect(error).toBe(failure)
      expect(error).not.toBeInstanceOf(PreviewAccessError)
    },
  )
})
