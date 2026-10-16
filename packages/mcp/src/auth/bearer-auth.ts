import type { AuthInfo, BearerAuthOptions } from '@modelcontextprotocol/server'

import {
  bearerAuthChallengeResponse,
  verifyBearerToken,
} from '@modelcontextprotocol/server'
import { createMiddleware } from 'hono/factory'

import { refusingRejected } from './rejected-token.js'

export interface BearerAuthEnv {
  Variables: { authInfo: AuthInfo }
}

export function bearerAuth(
  verify: Pick<BearerAuthOptions, 'verifier' | 'requiredScopes'>,
  challenge: Pick<BearerAuthOptions, 'requiredScopes' | 'resourceMetadataUrl'>,
) {
  return createMiddleware<BearerAuthEnv>(async (c, next) => {
    try {
      c.set(
        'authInfo',
        await verifyBearerToken(c.req.header('authorization'), {
          ...verify,
          verifier: refusingRejected(verify.verifier),
        }),
      )
    } catch (error) {
      return bearerAuthChallengeResponse(error, challenge)
    }
    await next()
  })
}
