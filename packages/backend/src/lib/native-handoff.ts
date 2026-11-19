import type { AuthContext, GenericEndpointContext } from '@better-auth/core'
import type { BetterAuthPlugin } from 'better-auth'
import type { Pool } from 'pg'

import {
  getOAuthProviderApi,
  type OAuthClaimExtensionInput,
  type OAuthProviderExtension,
  type OAuthRefreshToken,
} from '@better-auth/oauth-provider'
import {
  NATIVE_APP_CLIENT_PATH,
  NATIVE_HANDOFF_CODE_HEADER,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
} from '@rblocks/core/auth-actions'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import { createHash, randomBytes } from 'node:crypto'
import * as z from 'zod'

import { type AccessTokenAuth, verifiedAccessClaims } from '#pg/access-token.js'
import { activeBearerIdentity, readClaim } from '#pg/bearer-identity.js'

import type { TokenRequestBody } from './oauth-clients/narrow-scope.js'

import { AccessTokenError } from './access-token-error.js'
import { sessionHandoffClient } from './oauth-clients/schema.js'
import { storedOAuthClient } from './oauth-clients/stored-client.js'
import { pgErrorField } from './pg-error.js'
import { trustedOriginOf } from './trusted-origin.js'

const HANDOFF_TTL_SECONDS = 60
const HANDOFF_IDENTIFIER_PREFIX = 'native-handoff:'
const GRANT_ENDED = 'GRANT_ENDED'
const GRANT_LIVE_CONSTRAINT = 'session_grant_live'
const GRANT_SESSION_CLAIM = 'grant_sid'

const handoffSchema = z.object({
  userId: z.string(),
  grantClientId: z.string(),
  grantSessionId: z.string(),
  grantScope: z.string(),
  site: z.string(),
})

type Handoff = z.infer<typeof handoffSchema>

const advertisedClient = sessionHandoffClient.extend({
  redirectUris: z.array(z.string()).nonempty(),
  scopes: z.array(z.string()),
})

async function assertHandsOffSessions(
  ctx: GenericEndpointContext,
  clientId: string | null,
) {
  const client = sessionHandoffClient.safeParse(
    await storedOAuthClient(ctx.context, clientId),
  )
  if (!clientId || !client.success) {
    throw new APIError('FORBIDDEN', {
      message: 'This application cannot hand off its session.',
    })
  }
  return clientId
}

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
  const [grantClientId, identity] = await Promise.all([
    assertHandsOffSessions(ctx, readClaim(claims, 'azp')),
    activeBearerIdentity(claims, pool),
  ])
  const grantSessionId = readClaim(claims, GRANT_SESSION_CLAIM)
  if (identity?.kind !== 'user' || !grantSessionId) {
    throw unauthorized('This access token can no longer be handed off.')
  }
  return {
    userId: identity.userId,
    grantClientId,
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

async function consumeHandoff(ctx: GenericEndpointContext) {
  const code = ctx.headers?.get(NATIVE_HANDOFF_CODE_HEADER)
  const verification = code
    ? await ctx.context.internalAdapter.consumeVerificationValue(
        handoffIdentifier(code),
      )
    : null
  const handoff = verification
    ? handoffSchema.safeParse(JSON.parse(verification.value))
    : null
  if (!handoff?.success) {
    throw new APIError('BAD_REQUEST', {
      message: 'This handoff code is missing, invalid, used or expired.',
    })
  }
  return handoff.data
}

async function storeHandoff(ctx: GenericEndpointContext, handoff: Handoff) {
  const code = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000)
  await ctx.context.internalAdapter.createVerificationValue({
    identifier: handoffIdentifier(code),
    value: JSON.stringify(handoff),
    expiresAt,
  })
  return { code, expiresAt: Math.floor(expiresAt.getTime() / 1000) }
}

function assertOnSite(redirect: string, { site }: Handoff) {
  if (new URL(redirect).origin !== site) {
    throw new APIError('BAD_REQUEST', {
      message: 'The redirect leaves the site this code was minted for.',
    })
  }
}

async function createHandedOffSession(
  ctx: GenericEndpointContext,
  { userId, grantClientId, grantSessionId, grantScope }: Handoff,
) {
  const user = await ctx.context.internalAdapter.findUserById(userId)
  if (!user) throw unauthorized('This account no longer exists.', GRANT_ENDED)
  try {
    const session = await ctx.context.internalAdapter.createSession(
      userId,
      false,
      { grantClientId, grantSessionId, grantScope },
    )
    return { session, user }
  } catch (error) {
    if (pgErrorField(error, 'constraint') === GRANT_LIVE_CONSTRAINT) {
      throw unauthorized('The app was signed out.', GRANT_ENDED)
    }
    throw error
  }
}

async function refreshedGrantSessionId({
  ctx,
  opts,
}: OAuthClaimExtensionInput) {
  const { refresh_token: presented }: TokenRequestBody = ctx.body ?? {}
  if (typeof presented !== 'string') return
  const token = await getOAuthProviderApi(ctx, opts).hashToken(
    presented,
    'refresh_token',
  )
  const refreshToken = await ctx.context.adapter.findOne<OAuthRefreshToken>({
    model: 'oauthRefreshToken',
    where: [{ field: 'token', value: token }],
  })
  return refreshToken?.sessionId
}

/**
 * Names the sign-in behind a handoff client's grant in its access tokens, which a
 * handoff continues; `sid` stops naming it once that sign-in ends.
 */
export const nativeGrantClaim: OAuthProviderExtension = {
  claims: {
    accessToken: async (input) => {
      const client = { ...input.client, metadata: input.metadata }
      if (!sessionHandoffClient.safeParse(client).success) return {}
      const grantSessionId =
        input.sessionId ?? (await refreshedGrantSessionId(input))
      return grantSessionId ? { [GRANT_SESSION_CLAIM]: grantSessionId } : {}
    },
  },
}

const HANDOFF_PATHS = new Set([
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
])

/**
 * Lets a native app with session handoff sign its web views in: it trades its access token for a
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
          const minted = await storeHandoff(ctx, { ...grant, site })
          ctx.setHeader('cache-control', 'no-store')
          return ctx.json(minted)
        },
      ),
      redeemNativeHandoff: createAuthEndpoint(
        NATIVE_HANDOFF_REDEEM_PATH,
        {
          method: 'GET',
          requireHeaders: true,
          query: z.object({ redirect: z.url({ protocol: /^https?$/u }) }),
        },
        async (ctx) => {
          ctx.setHeader('cache-control', 'no-store')
          const handoff = await consumeHandoff(ctx)
          assertOnSite(ctx.query.redirect, handoff)
          await setSessionCookie(
            ctx,
            await createHandedOffSession(ctx, handoff),
          )
          throw new APIError('SEE_OTHER', undefined, {
            location: ctx.query.redirect,
          })
        },
      ),
      nativeAppClient: createAuthEndpoint(
        NATIVE_APP_CLIENT_PATH,
        {
          method: 'GET',
          query: z.object({ client_id: z.string() }),
          metadata: {
            openapi: {
              summary: 'Native app client for discovery',
              description:
                'The redirect URI and scopes of a native app client with session handoff, which a site advertises to its native app. 404 for any other client.',
            },
          },
        },
        async (ctx) => {
          const client = advertisedClient.safeParse(
            await storedOAuthClient(ctx.context, ctx.query.client_id),
          )
          if (!client.success) {
            throw new APIError('NOT_FOUND', {
              message: 'No native app client with session handoff has this id.',
            })
          }
          const {
            redirectUris: [redirectUri],
            scopes,
          } = client.data
          ctx.setHeader('cache-control', 'public, max-age=300')
          return ctx.json({ redirectUri, scopes })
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
