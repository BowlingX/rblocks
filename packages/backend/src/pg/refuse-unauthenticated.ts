import type { MiddlewareHandler } from 'hono'
import type { Pool } from 'pg'

import { DPOP_SIGNING_ALGORITHMS } from '@better-auth/core/oauth2'
import { authChallenge } from '@rblocks/core/auth-actions'
import { accepts } from 'hono/accepts'

import { AccessTokenError } from '#lib/access-token-error.js'
import { UnauthenticatedError } from '#lib/graphql-errors.js'
import { type CredentialAuth, requestPgSettings } from '#pg/pg-settings.js'

const GRAPHQL_RESPONSE = 'application/graphql-response+json'

const DPOP_ALGS = DPOP_SIGNING_ALGORITHMS.join(' ')

function challengesFor(refusal: UnauthenticatedError) {
  if (!(refusal instanceof AccessTokenError)) {
    return [
      authChallenge('Bearer', {}),
      authChallenge('DPoP', { algs: DPOP_ALGS }),
    ]
  }
  const { message, oauthError } = refusal
  return [
    authChallenge('Bearer', {
      error: oauthError === 'invalid_dpop_proof' ? 'invalid_token' : oauthError,
      error_description: message,
    }),
    authChallenge('DPoP', {
      error: oauthError,
      error_description: message,
      algs: DPOP_ALGS,
    }),
  ]
}

/**
 * Answers a GraphQL request whose credential no longer holds with a 401 before grafserv
 * runs it, which would print the error and answer 500. Other failures still reach
 * grafserv; WebSocket operations are checked one by one in the GraphQL context.
 */
export function refuseUnauthenticated(
  authInstance: CredentialAuth,
  pool: Pool,
): MiddlewareHandler {
  return async (c, next) => {
    const refusal = await requestPgSettings(c.req.raw, authInstance, pool).then(
      () => null,
      (error: unknown) =>
        error instanceof UnauthenticatedError ? error : null,
    )
    if (!refusal) return next()
    for (const challenge of challengesFor(refusal)) {
      c.header('WWW-Authenticate', challenge, { append: true })
    }
    const type = accepts(c, {
      header: 'Accept',
      supports: [GRAPHQL_RESPONSE, 'application/json'],
      default: GRAPHQL_RESPONSE,
    })
    return c.body(JSON.stringify({ errors: [refusal] }), 401, {
      'content-type': `${type}; charset=utf-8`,
    })
  }
}
