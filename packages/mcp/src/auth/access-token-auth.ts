import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'

import {
  DPOP_SIGNING_ALGORITHMS,
  type DpopReplayStore,
  enforceDpopBinding,
  isDpopBindingError,
  parseAccessTokenAuthorization,
} from '@better-auth/core/oauth2'
import {
  bearerAuthChallengeResponse,
  OAuthError,
  OAuthErrorCode,
} from '@modelcontextprotocol/server'
import { createMiddleware } from 'hono/factory'

import { refusingRejected } from './rejected-token.js'
import { invalidToken } from './verifier.js'

export interface AccessTokenAuthEnv {
  Variables: { authInfo: AuthInfo }
}

interface ChallengeOptions {
  requiredScopes?: readonly string[]
  resourceMetadataUrl: string
}

/** Answered like an invalid token; the DPoP challenge names the proof as the problem. */
class InvalidDpopProof extends OAuthError {
  constructor(message: string) {
    super(OAuthErrorCode.InvalidToken, message)
  }
}

function quoted(value: string) {
  return value
    .replaceAll(/[\\"]/gu, String.raw`\$&`)
    .replaceAll(/[^ -~]/gu, ' ')
}

function dpopChallenge(error: OAuthError, scopes: readonly string[]) {
  const code =
    error instanceof InvalidDpopProof ? 'invalid_dpop_proof' : error.code
  return [
    `DPoP error="${code}"`,
    `error_description="${quoted(error.message)}"`,
    ...(scopes.length > 0 ? [`scope="${scopes.join(' ')}"`] : []),
    `algs="${DPOP_SIGNING_ALGORITHMS.join(' ')}"`,
  ].join(', ')
}

/** The SDK's Bearer challenge, plus a DPoP one so a client learns either scheme is accepted (RFC 9449 §7.1). */
export function challengeResponse(error: unknown, options: ChallengeOptions) {
  const requiredScopes = [...(options.requiredScopes ?? [])]
  const response = bearerAuthChallengeResponse(error, {
    requiredScopes,
    resourceMetadataUrl: options.resourceMetadataUrl,
  })
  if (error instanceof OAuthError && response.headers.has('www-authenticate')) {
    response.headers.append(
      'www-authenticate',
      dpopChallenge(error, requiredScopes),
    )
  }
  return response
}

function bindingRefusal(error: unknown) {
  if (!isDpopBindingError(error)) return error
  return error.code === 'invalid_dpop_proof'
    ? new InvalidDpopProof(error.message)
    : invalidToken(error.message)
}

/**
 * Accepts a bearer token and a DPoP-bound one sent with the DPoP scheme and a
 * proof for `resource`; refuses a bound token presented as a bearer (RFC 9449 §7.2).
 */
export function accessTokenAuth(
  verify: {
    verifier: OAuthTokenVerifier
    requiredScopes: readonly string[]
    /** The canonical URL clients sign their proofs for, whatever URL the request arrived on. */
    resource: string
    replayStore: DpopReplayStore
  },
  challenge: ChallengeOptions,
) {
  const verifier = refusingRejected(verify.verifier)
  const requiredScopes = new Set(verify.requiredScopes)

  async function authenticate(request: Request) {
    const authorization = parseAccessTokenAuthorization(
      request.headers.get('authorization'),
    )
    if (!authorization || authorization.scheme === 'Unknown') {
      throw invalidToken('Missing Bearer or DPoP authorization')
    }
    const authInfo = await verifier.verifyAccessToken(authorization.token)
    await enforceDpopBinding({
      payload: { cnf: authInfo.extra?.['cnf'] },
      authorization,
      proofJwt: request.headers.get('dpop'),
      method: request.method,
      url: verify.resource,
      replayStore: verify.replayStore,
    }).catch((error: unknown) => {
      throw bindingRefusal(error)
    })
    if (!new Set(authInfo.scopes).isSupersetOf(requiredScopes)) {
      throw new OAuthError(
        OAuthErrorCode.InsufficientScope,
        'Insufficient scope',
      )
    }
    if ((authInfo.expiresAt ?? 0) < Date.now() / 1000) {
      throw invalidToken('Token has expired')
    }
    return authInfo
  }

  return createMiddleware<AccessTokenAuthEnv>(async (c, next) => {
    try {
      c.set('authInfo', await authenticate(c.req.raw))
    } catch (error) {
      return challengeResponse(error, challenge)
    }
    await next()
  })
}
