import type { Pool } from 'pg'

import { sso } from '@better-auth/sso'

import { ssoProviderAdditionalFields } from './config.js'
import { createResolveUser } from './resolve-user.js'

export function createSsoPlugin(pool: Pool) {
  return sso({
    resolveUser: createResolveUser(pool),
    disableImplicitSignUp: true,
    providersLimit: 0,
    schema: { ssoProvider: { additionalFields: ssoProviderAdditionalFields } },
  })
}
