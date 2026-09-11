import { sso } from '@better-auth/sso'

import { ssoProviderAdditionalFields } from './config.js'
import { createResolveUser } from './resolve-user.js'

export function createSsoPlugin() {
  return sso({
    resolveUser: createResolveUser(),
    disableImplicitSignUp: true,
    providersLimit: 0,
    schema: { ssoProvider: { additionalFields: ssoProviderAdditionalFields } },
  })
}
