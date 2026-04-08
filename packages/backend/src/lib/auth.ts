import type { Pool } from 'pg'
import { betterAuth } from 'better-auth'
import type { BetterAuthPlugin } from 'better-auth'
import { passkey } from '@better-auth/passkey'
import { admin as adminPlugin, openAPI, twoFactor } from 'better-auth/plugins'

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
    advanced: {
      cookiePrefix: 'rblocks',
      defaultCookieAttributes: {
        path: '/api',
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
