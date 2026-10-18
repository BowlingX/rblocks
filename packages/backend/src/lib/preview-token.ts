import type { BetterAuthPlugin } from 'better-auth'
import type { Pool } from 'pg'

import {
  PREVIEW_PURPOSE,
  PREVIEW_TOKEN_PATH,
  PREVIEW_TOKEN_TYPE,
  previewClaimsSchema,
} from '@rblocks/core/preview'
import {
  APIError,
  createAuthEndpoint,
  sessionMiddleware,
} from 'better-auth/api'
import { signJWT } from 'better-auth/plugins/jwt'
import * as z from 'zod'

import { config } from '../config.js'
import { currentUserIdentity } from '../pg/user-role.js'
import { appPermissionsForRole } from './permissions.js'

export const PREVIEW_PERMISSIONS = [
  'content_read',
  'content_read_published',
  'asset_read',
] as const

/** Only this session can keep its preview alive; a signed token alone cannot outlive logout. */
export async function previewIdentity(pool: Pool, payload: unknown) {
  const parsed = previewClaimsSchema.safeParse(payload)
  if (!parsed.success || parsed.data.exp <= Date.now() / 1000) return null
  const { sub, sid, iat } = parsed.data
  const { rows } = await pool.query<{ role: string | null; expiresAt: Date }>(
    `select u.role, s."expiresAt" from app_auth."session" s join app_auth."user" u on u.id = s."userId" where s.id = $1 and s."userId" = $2 and s."expiresAt" > now()`,
    [sid, sub],
  )
  if (rows.length === 0) return null
  const identity = await currentUserIdentity(pool, sub, null, iat)
  if (!identity || identity.secondFactorPending) return null
  const allowed = appPermissionsForRole(rows[0]!.role ?? 'user')
  if (!allowed.includes('content_read')) return null
  return {
    kind: 'user' as const,
    userId: sub,
    clientId: null,
    role: identity.role,
    email: identity.email,
    name: identity.name,
    secondFactorPending: false,
    permissions: PREVIEW_PERMISSIONS.filter((permission) =>
      allowed.includes(permission),
    ),
    grantable: [],
    sessionExpiresAt: Math.floor(rows[0]!.expiresAt.getTime() / 1000),
  }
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
          const issuedAt = Math.floor(Date.now() / 1000)
          const expiresAt = Math.min(
            issuedAt + config.PREVIEW_TOKEN_TTL_SECONDS,
            Math.floor(session.expiresAt.getTime() / 1000),
          )
          const payload = {
            purpose: PREVIEW_PURPOSE,
            sub: user.id,
            sid: session.id,
            site,
            iat: issuedAt,
            exp: expiresAt,
            iss: config.AUTH_ISSUER,
            aud: [...new Set([config.AUTH_AUDIENCE, site])],
          }
          const identity = await previewIdentity(pool, payload)
          if (!identity) {
            throw new APIError('FORBIDDEN', {
              message: 'Draft content access is required.',
            })
          }
          payload.exp = Math.min(payload.exp, identity.sessionExpiresAt)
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
