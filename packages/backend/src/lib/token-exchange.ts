import type {
  OAuthExtensionGrantHandlerInput,
  OAuthProviderApi,
  OAuthProviderExtension,
} from '@better-auth/oauth-provider'
import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import {
  ACCESS_TOKEN_TYPE,
  INSUFFICIENT_USER_AUTHENTICATION,
  TOKEN_EXCHANGE_GRANT,
} from '@rblocks/core/auth-actions'
import { APIError } from 'better-auth/api'
import { verifyJWT } from 'better-auth/plugins'
import * as z from 'zod'

import { config } from '#config.js'
import {
  readClaim,
  resolveBearerIdentity,
  SECOND_FACTOR_REQUIRED_MESSAGE,
} from '#pg/bearer-identity.js'

/** Scopes an exchanged token never carries: it gets no refresh or ID token. */
const UNEXCHANGED_SCOPES = new Set(['openid', 'offline_access'])

const TARGET_FIELDS = new Set<PropertyKey>(['resource', 'audience'])

const scopeList = (scope: string) => scope.split(' ').filter(Boolean)

const target = z
  .literal(config.AUTH_AUDIENCE, {
    error: `Tokens can only be exchanged for ${config.AUTH_AUDIENCE}`,
  })
  .optional()

const exchangeRequest = z.object({
  subject_token: z.string({ error: 'subject_token is required' }).min(1),
  subject_token_type: z.literal(ACCESS_TOKEN_TYPE, {
    error: `subject_token_type must be ${ACCESS_TOKEN_TYPE}`,
  }),
  requested_token_type: z
    .literal(ACCESS_TOKEN_TYPE, {
      error: `requested_token_type must be ${ACCESS_TOKEN_TYPE}`,
    })
    .optional(),
  actor_token: z
    .undefined({
      error:
        'The authenticated client is the actor; actor_token is not supported',
    })
    .optional(),
  resource: target,
  audience: target,
  scope: z.string().transform(scopeList).optional(),
})

const exchangerMetadata = z.object({
  provisioned: z.literal(true),
  subjectResources: z
    .array(z.string())
    .default(() => [...config.MCP_RESOURCES]),
})

function exchangeError(error: string, description: string) {
  return new APIError('BAD_REQUEST', { error, error_description: description })
}

const subjectCannotAct = () =>
  exchangeError('invalid_grant', 'The subject can no longer act')

function readRequest(body: unknown) {
  const parsed = exchangeRequest.safeParse(body ?? {})
  if (parsed.success) return parsed.data
  const [issue] = parsed.error.issues
  throw exchangeError(
    TARGET_FIELDS.has(issue?.path[0] ?? '')
      ? 'invalid_target'
      : 'invalid_request',
    issue?.message ?? 'Invalid token exchange request',
  )
}

/** The MCP resources a provisioned resource server exchanges tokens for: its own list, or every configured one. */
function subjectResourcesOf({ metadata }: { metadata?: unknown }) {
  const parsed = exchangerMetadata.safeParse(
    typeof metadata === 'string' ? JSON.parse(metadata) : metadata,
  )
  if (!parsed.success) {
    throw exchangeError(
      'unauthorized_client',
      'Only provisioned resource servers exchange tokens',
    )
  }
  return parsed.data.subjectResources
}

async function verifiedSubject(token: string, audiences: string[]) {
  const claims = await verifyJWT(token, {
    jwt: { issuer: config.AUTH_ISSUER, audience: audiences },
  })
  if (!claims || !readClaim(claims, 'azp')) {
    throw exchangeError(
      'invalid_grant',
      'subject_token is not an active access token for this client',
    )
  }
  if (claims['act'] !== undefined) {
    throw exchangeError('invalid_grant', 'subject_token was already exchanged')
  }
  return claims
}

function exchangedScopes(claims: JWTPayload, requested: string[] | undefined) {
  const granted = scopeList(readClaim(claims, 'scope') ?? '')
  const scopes = requested ?? granted
  const widened = scopes.find((scope) => !granted.includes(scope))
  if (widened) {
    throw exchangeError(
      'invalid_scope',
      `subject_token does not grant ${widened}`,
    )
  }
  return scopes.filter((scope) => !UNEXCHANGED_SCOPES.has(scope))
}

type AgentClient = NonNullable<
  Awaited<ReturnType<OAuthProviderApi['getClient']>>
>

/** The stored agent; `getClient` would also re-run client discovery, fetching a CIMD document on every exchange. */
async function activeAgent(
  { ctx }: OAuthExtensionGrantHandlerInput,
  clientId: string | null,
) {
  const agent = clientId
    ? await ctx.context.adapter.findOne<AgentClient>({
        model: 'oauthClient',
        where: [{ field: 'clientId', value: clientId }],
      })
    : null
  if (!agent || agent.disabled) throw subjectCannotAct()
  return agent
}

/** The agent and, for a delegated token, the user the exchanged token acts as. */
async function actingSubject(
  pool: Pool,
  input: OAuthExtensionGrantHandlerInput,
  claims: JWTPayload,
) {
  const [identity, client] = await Promise.all([
    resolveBearerIdentity(claims, pool),
    activeAgent(input, readClaim(claims, 'azp')),
  ])
  if (!identity) throw subjectCannotAct()
  if (identity.secondFactorPending) {
    throw exchangeError(
      INSUFFICIENT_USER_AUTHENTICATION,
      SECOND_FACTOR_REQUIRED_MESSAGE,
    )
  }
  if (identity.kind === 'machine') return { client }
  const user = await input.ctx.context.internalAdapter.findUserById(
    identity.userId,
  )
  if (!user) throw subjectCannotAct()
  return { client, user }
}

async function exchangeToken(
  pool: Pool,
  input: OAuthExtensionGrantHandlerInput,
) {
  const { ctx, provider } = input
  const { client: exchanger } = await provider.authenticateClient()
  const subjectResources = subjectResourcesOf(exchanger)
  if (!ctx.request?.headers.get('dpop')) {
    throw exchangeError(
      'invalid_dpop_proof',
      'Exchanged tokens are DPoP-bound; send a DPoP proof',
    )
  }
  const request = readRequest(ctx.body)
  const claims = await verifiedSubject(request.subject_token, subjectResources)
  return provider.issueTokens({
    ...(await actingSubject(pool, input, claims)),
    sessionId: readClaim(claims, 'sid') ?? undefined,
    scopes: exchangedScopes(claims, request.scope),
    resources: [config.AUTH_AUDIENCE],
    accessTokenClaims: { act: { sub: exchanger.clientId } },
    tokenResponse: { issued_token_type: ACCESS_TOKEN_TYPE },
  })
}

/**
 * RFC 8693 token exchange for resource servers such as a separately hosted MCP
 * endpoint: a provisioned resource-server client trades a token audience-bound to
 * it for a backend token on the same user and agent, naming itself in `act`.
 */
export function tokenExchangeExtension(pool: Pool): OAuthProviderExtension {
  return {
    grants: {
      [TOKEN_EXCHANGE_GRANT]: (input) => exchangeToken(pool, input),
    },
  }
}
