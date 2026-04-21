import type { BetterAuthPlugin } from 'better-auth'
import type { Pool } from 'pg'

import { passkey } from '@better-auth/passkey'
import { betterAuth } from 'better-auth'
import { admin as adminPlugin, openAPI, twoFactor } from 'better-auth/plugins'

import { config } from '../config.js'
import { authPool } from '../pg/pool.js'
import { ac, roles } from './permissions.js'

export function createAuth<const T extends BetterAuthPlugin[]>(
  pool: Pool,
  extraPlugins?: T,
) {
  return betterAuth({
    basePath: '/api/auth',
    database: pool,
    emailAndPassword: {
      enabled: true,
    },
    trustedOrigins: config.TRUSTED_ORIGINS as string[],
    advanced: {
      cookiePrefix: 'rblocks',
      defaultCookieAttributes: {
        path: '/api',
        sameSite: 'lax',
      },
    },
    plugins: [
      openAPI(),
      twoFactor(),
      passkey(),
      adminPlugin({
        ac,
        roles,
        defaultRole: 'user',
      }),
      ...(extraPlugins ?? []),
    ] as const,
  })
}

export const auth = createAuth(authPool)
