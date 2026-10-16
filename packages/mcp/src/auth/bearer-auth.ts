import type { AuthInfo, BearerAuthOptions } from '@modelcontextprotocol/server'

import {
  bearerAuthChallengeResponse,
  OAuthError,
  OAuthErrorCode,
  verifyBearerToken,
} from '@modelcontextprotocol/server'
import { createMiddleware } from 'hono/factory'

import { isTokenRejected } from './rejected-token.js'

export interface BearerAuthEnv {
  Variables: { authInfo: AuthInfo }
}

export function bearerAuth(
  verify: Pick<BearerAuthOptions, 'verifier' | 'requiredScopes'>,
  challenge: Pick<BearerAuthOptions, 'requiredScopes' | 'resourceMetadataUrl'>,
) {
  return createMiddleware<BearerAuthEnv>(async (c, next) => {
    let authInfo: AuthInfo
    try {
      authInfo = await verifyBearerToken(c.req.header('authorization'), verify)
    } catch (error) {
      return bearerAuthChallengeResponse(error, challenge)
    }
    if (isTokenRejected(authInfo)) {
      return bearerAuthChallengeResponse(
        new OAuthError(
          OAuthErrorCode.InvalidToken,
          'The access token was revoked',
        ),
        challenge,
      )
    }
    c.set('authInfo', authInfo)
    await next()
  })
}
