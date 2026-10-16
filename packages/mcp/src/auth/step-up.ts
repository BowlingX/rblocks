import {
  bearerAuthChallengeResponse,
  isSpecType,
  OAuthError,
  OAuthErrorCode,
} from '@modelcontextprotocol/server'
import { createMiddleware } from 'hono/factory'

import { requiredScopes } from '#tool-scopes.js'

import type { BearerAuthEnv } from './bearer-auth.js'

import { withGrantableScopes } from './grantable-scopes.js'
import { markTokenRejected } from './rejected-token.js'
import { invalidToken } from './verifier.js'

export interface StepUpEnv {
  Variables: BearerAuthEnv['Variables'] & { parsedBody: unknown }
}

async function bodyOf(request: Request): Promise<unknown> {
  if (request.method !== 'POST') return undefined
  return await request
    .clone()
    .json()
    .catch(() => {})
}

function callScopes(messages: unknown[]) {
  return messages.flatMap((message) =>
    isSpecType.CallToolRequest(message)
      ? requiredScopes(message.params.name, message.params.arguments)
      : [],
  )
}

/**
 * Refuses an uncovered tool call with an HTTP 403 before the SDK turns it into a tool result, so the client steps up,
 * and a tool listing whose token the backend no longer accepts with an HTTP 401, so the client re-authenticates.
 */
export function stepUpGate(options: {
  resourceMetadataUrl: string
  loadGrantableScopes: (
    token: string,
  ) => Promise<readonly string[] | 'refused' | null>
}) {
  return createMiddleware<StepUpEnv>(async (c, next) => {
    const body = await bodyOf(c.req.raw)
    const messages: unknown[] = Array.isArray(body) ? body : [body]
    const authInfo = c.get('authInfo')
    const required = callScopes(messages)
    const granted = new Set(authInfo.scopes)
    const missing = required.filter((scope) => !granted.has(scope))
    if (missing.length > 0) {
      return bearerAuthChallengeResponse(
        new OAuthError(
          OAuthErrorCode.InsufficientScope,
          `This call needs the ${missing.join(' ')} scope`,
        ),
        {
          requiredScopes: [...granted.union(new Set(required))],
          resourceMetadataUrl: options.resourceMetadataUrl,
        },
      )
    }
    if (messages.some((message) => isSpecType.ListToolsRequest(message))) {
      const grantable = await options.loadGrantableScopes(authInfo.token)
      if (grantable === 'refused') {
        markTokenRejected(authInfo)
        return bearerAuthChallengeResponse(
          invalidToken('The access token was revoked'),
          { resourceMetadataUrl: options.resourceMetadataUrl },
        )
      }
      c.set('authInfo', withGrantableScopes(authInfo, grantable))
    }
    c.set('parsedBody', body)
    await next()
  })
}
