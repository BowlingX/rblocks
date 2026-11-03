import type { AuthContext, GenericEndpointContext } from '@better-auth/core'
import type { BetterAuthPlugin } from 'better-auth'
import type { Pool } from 'pg'

import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
} from '@rblocks/core/auth-actions'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import { createHash, randomBytes } from 'node:crypto'
import * as z from 'zod'

import { type AccessTokenAuth, verifiedAccessClaims } from '#pg/access-token.js'
import { activeBearerIdentity, readClaim } from '#pg/bearer-identity.js'

import { AccessTokenError } from './access-token-error.js'
import { pgErrorField } from './pg-error.js'
import { trustedOriginOf } from './trusted-origin.js'

const HANDOFF_TTL_SECONDS = 60
const HANDOFF_IDENTIFIER_PREFIX = 'native-handoff:'
const GRANT_ENDED = 'GRANT_ENDED'
const GRANT_LIVE_CONSTRAINT = 'session_grant_live'

const handoffSchema = z.object({
  userId: z.string(),
  grantSessionId: z.string(),
  grantScope: z.string(),
  site: z.string(),
})

type Handoff = z.infer<typeof handoffSchema>

function handoffIdentifier(code: string) {
  const digest = createHash('sha256').update(code).digest('base64url')
  return `${HANDOFF_IDENTIFIER_PREFIX}${digest}`
}

function unauthorized(message: string, code = 'invalid_token') {
  return new APIError('UNAUTHORIZED', { code, message })
}

/** The keys of the auth instance the plugin runs in, as one source, so better-auth's JWKS cache holds across requests. */
function instanceKeys(context: AuthContext): AccessTokenAuth {
  const jwt = context.getPlugin('jwt')
  if (!jwt) throw new Error('The native handoff needs the jwt plugin.')
  return {
    api: { getJwks: () => jwt.endpoints.getJwks({ context }) },
    $context: Promise.resolve(context),
  }
}

async function bearerClaims(
  ctx: GenericEndpointContext,
  keys: AccessTokenAuth,
) {
  const claims =
    ctx.request &&
    (await verifiedAccessClaims(ctx.request, keys).catch((error: unknown) => {
      throw error instanceof AccessTokenError
        ? unauthorized(error.message, error.oauthError)
        : error
    }))
  if (!claims) throw unauthorized('An access token is required.')
  return claims
}

/** The grant the native app's access token stands for, which the handed-off session continues. */
async function handoffGrant(
  ctx: GenericEndpointContext,
  keys: AccessTokenAuth,
  pool: Pool,
) {
  const claims = await bearerClaims(ctx, keys)
  if (readClaim(claims, 'azp') !== NATIVE_APP_CLIENT_ID) {
    throw new APIError('FORBIDDEN', {
      message: 'Only the native editor can hand off its session.',
    })
  }
  const identity = await activeBearerIdentity(claims, pool)
  const grantSessionId = readClaim(claims, 'sid')
  if (identity?.kind !== 'user' || !grantSessionId) {
    throw unauthorized('This access token can no longer be handed off.')
  }
  return {
    userId: identity.userId,
    grantSessionId,
    grantScope: readClaim(claims, 'scope') ?? '',
  }
}

function trustedSite(site: string) {
  const origin = trustedOriginOf(site)
  if (!origin) {
    throw new APIError('FORBIDDEN', {
      message: 'This site is not a trusted origin.',
    })
  }
  return origin
}

/**
 * The web view opens the redeem link itself, which browsers mark `Sec-Fetch-Site: none`;
 * a link followed from another site must not sign the browser in to someone else's account.
 */
function assertOpenedDirectly(ctx: GenericEndpointContext) {
  const site = ctx.headers?.get('sec-fetch-site')
  if (site && site !== 'none') {
    throw new APIError('FORBIDDEN', {
      message: 'A handoff link only works when the app opens it.',
    })
  }
}

async function consumeHandoff(ctx: GenericEndpointContext, code: string) {
  const verification =
    await ctx.context.internalAdapter.consumeVerificationValue(
      handoffIdentifier(code),
    )
  const handoff = verification
    ? handoffSchema.safeParse(JSON.parse(verification.value))
    : null
  if (!handoff?.success) {
    throw new APIError('BAD_REQUEST', {
      message: 'This handoff code is invalid, used or expired.',
    })
  }
  return handoff.data
}

async function createHandedOffSession(
  ctx: GenericEndpointContext,
  { userId, grantSessionId, grantScope }: Handoff,
) {
  const user = await ctx.context.internalAdapter.findUserById(userId)
  if (!user) throw unauthorized('This account no longer exists.', GRANT_ENDED)
  try {
    const session = await ctx.context.internalAdapter.createSession(
      userId,
      false,
      { grantClientId: NATIVE_APP_CLIENT_ID, grantSessionId, grantScope },
    )
    return { session, user }
  } catch (error) {
    if (pgErrorField(error, 'constraint') === GRANT_LIVE_CONSTRAINT) {
      throw unauthorized('The app was signed out.', GRANT_ENDED)
    }
    throw error
  }
}

const HANDOFF_PATHS = new Set([
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
])

/**
 * Lets the native editor sign its web views in: it trades its access token for a
 * single-use code, which a web view redeems for a session cookie. That session holds
 * at most the token's scopes and ends with the app's grant.
 */
export function nativeHandoff(pool: Pool) {
  let keys: AccessTokenAuth | undefined
  const verificationKeys = () => {
    if (!keys) throw new APIError('INTERNAL_SERVER_ERROR')
    return keys
  }
  return {
    id: 'rblocks-native-handoff',
    init(context) {
      keys = instanceKeys(context)
    },
    endpoints: {
      mintNativeHandoff: createAuthEndpoint(
        NATIVE_HANDOFF_MINT_PATH,
        {
          method: 'POST',
          body: z.object({ site: z.url({ protocol: /^https?$/u }) }),
        },
        async (ctx) => {
          const grant = await handoffGrant(ctx, verificationKeys(), pool)
          const site = trustedSite(ctx.body.site)
          const code = randomBytes(32).toString('base64url')
          const expiresAt = new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000)
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: handoffIdentifier(code),
            value: JSON.stringify({ ...grant, site } satisfies Handoff),
            expiresAt,
          })
          ctx.setHeader('cache-control', 'no-store')
          return ctx.json({
            code,
            expiresAt: Math.floor(expiresAt.getTime() / 1000),
          })
        },
      ),
      redeemNativeHandoff: createAuthEndpoint(
        NATIVE_HANDOFF_REDEEM_PATH,
        {
          method: 'GET',
          query: z.object({
            code: z.string().min(1),
            redirect: z.url({ protocol: /^https?$/u }),
          }),
        },
        async (ctx) => {
          ctx.setHeader('cache-control', 'no-store')
          ctx.setHeader('referrer-policy', 'no-referrer')
          assertOpenedDirectly(ctx)
          const handoff = await consumeHandoff(ctx, ctx.query.code)
          if (new URL(ctx.query.redirect).origin !== handoff.site) {
            throw new APIError('BAD_REQUEST', {
              message: 'The redirect leaves the site this code was minted for.',
            })
          }
          await setSessionCookie(
            ctx,
            await createHandedOffSession(ctx, handoff),
          )
          throw new APIError('SEE_OTHER', undefined, {
            location: ctx.query.redirect,
          })
        },
      ),
    },
    rateLimit: [
      {
        pathMatcher: (path: string) => HANDOFF_PATHS.has(path),
        window: 60,
        max: 20,
      },
    ],
  } satisfies BetterAuthPlugin
}
