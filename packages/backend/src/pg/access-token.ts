import type {
  AccessTokenAuthorization,
  DpopReplayReservations,
} from '@better-auth/core/oauth2'
import type { JSONWebKeySet, JWTPayload } from 'jose'

import {
  createDpopReplayStore,
  enforceDpopBinding,
  isDpopBindingError,
  parseAccessTokenAuthorization,
} from '@better-auth/core/oauth2'
import { verifyJwsAccessToken } from 'better-auth/oauth2'

import { config } from '#config.js'
import { AccessTokenError } from '#lib/access-token-error.js'
import { resolveAllowedOrigin } from '#lib/allowed-host.js'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

/** The request a credential arrived on; a DPoP proof signs its method and URL. */
export interface CredentialRequest {
  headers: Headers
  method: string
  url: string
  /** The socket a WebSocket operation runs on: all its operations share one upgrade proof. */
  socket?: object
}

/** Where verification reads the signing keys: the auth instance's `api`, or a plugin's own JWKS endpoint. */
interface JwksSource {
  getJwks: (input: Record<string, never>) => Promise<JSONWebKeySet>
}

export interface AccessTokenAuth {
  api: JwksSource
  $context: Promise<{ internalAdapter: DpopReplayReservations }>
}

export function presentedAccessToken(headers: Headers) {
  const authorization = parseAccessTokenAuthorization(
    headers.get('authorization'),
  )
  return authorization?.scheme === 'Unknown' ? undefined : authorization
}

/** The public URL the client addressed; a request through an unlisted host, such as an internal hop, addresses `AUTH_AUDIENCE`. */
function publicUrl({ headers, url }: CredentialRequest) {
  const origin =
    resolveAllowedOrigin(headers, url) ?? new URL(config.AUTH_AUDIENCE).origin
  return `${origin}${new URL(url).pathname}`
}

async function senderBinding(
  claims: JWTPayload,
  request: CredentialRequest,
  authorization: AccessTokenAuthorization,
  authInstance: AccessTokenAuth,
) {
  const { internalAdapter } = await authInstance.$context
  await enforceDpopBinding({
    payload: claims,
    authorization,
    proofJwt: request.headers.get('dpop'),
    method: request.method,
    url: publicUrl(request),
    replayStore: createDpopReplayStore(internalAdapter),
  })
}

const socketBindings = new WeakMap<object, Promise<void>>()

function checkedBinding(...args: Parameters<typeof senderBinding>) {
  const { socket } = args[1]
  if (!socket) return senderBinding(...args)
  const check =
    socketBindings.get(socket) ??
    senderBinding(...args).catch((error: unknown) => {
      socketBindings.delete(socket)
      throw error
    })
  socketBindings.set(socket, check)
  return check
}

async function enforceSenderConstraint(
  ...args: Parameters<typeof senderBinding>
) {
  try {
    await checkedBinding(...args)
  } catch (error) {
    if (isDpopBindingError(error)) {
      throw new AccessTokenError(error.message, error.code)
    }
    throw error
  }
}

async function tryVerifyServiceToken(token: string, keys: JwksSource) {
  try {
    return await verifyJwsAccessToken(token, {
      // better-auth only uses its 5-minute JWKS cache with a stable key object.
      jwksCacheKey: keys,
      jwksFetch: async () => {
        return await keys.getJwks({})
      },
      verifyOptions: {
        issuer: config.AUTH_ISSUER,
        audience: config.AUTH_AUDIENCE,
      },
    })
  } catch {
    return null
  }
}

/**
 * Null when no access token is presented; throws when one is presented but fails
 * verification or its DPoP binding, so it never silently falls through to anon.
 */
export async function verifiedAccessClaims(
  request: CredentialRequest,
  authInstance: AccessTokenAuth,
) {
  const authorization = presentedAccessToken(request.headers)
  if (!authorization) return null
  const claims = await tryVerifyServiceToken(
    authorization.token,
    authInstance.api,
  )
  if (!claims) throw new AccessTokenError(INVALID_BEARER_MESSAGE)
  await enforceSenderConstraint(claims, request, authorization, authInstance)
  return claims
}
