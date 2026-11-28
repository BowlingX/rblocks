import type { BetterAuthPlugin } from 'better-auth'
import type { Pool } from 'pg'

import {
  previewAudience,
  previewPreferencesSchema,
  PREVIEW_TOKEN_PATH,
  PREVIEW_TOKEN_TYPE,
} from '@rblocks/core/preview'
import {
  APIError,
  createAuthEndpoint,
  sessionMiddleware,
} from 'better-auth/api'
import { signJWT } from 'better-auth/plugins/jwt'
import * as z from 'zod'

import { config } from '#config.js'
import { currentUserIdentity } from '#pg/user-role.js'

import { DEFAULT_ROLE, sessionPermissions } from './permissions.js'

async function canPreview(
  pool: Pool,
  userId: string,
  role: unknown,
  grantScope: unknown,
) {
  const permissions = sessionPermissions(
    typeof role === 'string' ? role : DEFAULT_ROLE,
    typeof grantScope === 'string' ? grantScope : null,
  )
  if (!permissions.includes('content_read')) return false
  const identity = await currentUserIdentity(pool, userId)
  return identity !== null && !identity.secondFactorPending
}

export function previewTokens(pool: Pool) {
  return {
    id: 'rblocks-preview',
    endpoints: {
      previewToken: createAuthEndpoint(
        PREVIEW_TOKEN_PATH,
        {
          method: 'POST',
          body: z.object({ site: z.url({ protocol: /^https?$/u }) }),
          use: [sessionMiddleware],
        },
        async (ctx) => {
          const site = new URL(ctx.body.site).origin
          if (!config.PREVIEW_ORIGINS.includes(site)) {
            throw new APIError('FORBIDDEN', {
              message: 'This site is not configured for preview.',
            })
          }
          const { session, user } = ctx.context.session
          const allowed = await canPreview(
            pool,
            user.id,
            user['role'],
            session['grantScope'],
          )
          if (!allowed) {
            throw new APIError('FORBIDDEN', {
              message: 'Draft content access is required.',
            })
          }
          const issuedAt = Math.floor(Date.now() / 1000)
          const payload = {
            sub: user.id,
            iat: issuedAt,
            exp: Math.min(
              issuedAt + config.PREVIEW_TOKEN_TTL_SECONDS,
              Math.floor(session.expiresAt.getTime() / 1000),
            ),
            iss: config.AUTH_ISSUER,
            aud: previewAudience(site),
            preferences: previewPreferencesSchema.parse(user),
          }
          const token = await signJWT(ctx, {
            payload,
            header: { typ: PREVIEW_TOKEN_TYPE },
          })
          ctx.setHeader('cache-control', 'no-store')
          return ctx.json({ token, expiresAt: payload.exp })
        },
      ),
    },
    rateLimit: [
      {
        pathMatcher: (path: string) => path === PREVIEW_TOKEN_PATH,
        window: 60,
        max: 30,
      },
    ],
  } satisfies BetterAuthPlugin
}
