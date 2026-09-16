import { parseEnv } from '@henriquecarv/znv'
import { z } from 'zod'

import {
  readProviderRow,
  upsertIdentityProvider,
} from '#lib/sso/identity-providers.js'
import { authPool } from '#pg/pool.js'

const fixturesConfig = parseEnv(process.env, {
  FIXTURES_SSO_PROVIDER_ID: z.string().min(1),
  FIXTURES_SSO_ISSUER: z.url(),
  FIXTURES_SSO_CLIENT_ID: z.string().min(1),
  FIXTURES_SSO_CLIENT_SECRET: z.string().min(1),
})

const providerId = fixturesConfig.FIXTURES_SSO_PROVIDER_ID

if (!(await readProviderRow(authPool, providerId))) {
  await upsertIdentityProvider(
    authPool,
    {
      providerId,
      displayName: 'Dex',
      issuer: fixturesConfig.FIXTURES_SSO_ISSUER,
      clientId: fixturesConfig.FIXTURES_SSO_CLIENT_ID,
      clientSecret: fixturesConfig.FIXTURES_SSO_CLIENT_SECRET,
      scopes: ['openid', 'email', 'profile', 'groups'],
      roleMapping: {
        claim: 'groups',
        map: { 'rblocks-admins': 'admin', 'rblocks-publishers': 'publisher' },
      },
    },
    null,
    { replace: false },
  )
}

await authPool.end()
