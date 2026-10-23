import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'

import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server'
import { createRemoteJWKSet, jwtVerify } from 'jose'

export interface JwksVerifierOptions {
  /** JWKS endpoint of the better-auth authorization server, e.g. `<authUrl>/jwks`. */
  jwksUrl: string
  /** Expected `iss` claim, e.g. `https://auth.example.com/api/auth`. */
  issuer: string
  /** Expected `aud` claim: the canonical URL of this MCP endpoint (RFC 8707 `resource`). */
  audience: string
}

export function invalidToken(message: string): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidToken, message)
}

function readScopes(scope: unknown): string[] {
  if (typeof scope !== 'string') return []
  return scope.split(' ').filter(Boolean)
}

export function createJwksVerifier(
  options: JwksVerifierOptions,
): OAuthTokenVerifier {
  const jwks = createRemoteJWKSet(new URL(options.jwksUrl))
  const resource = new URL(options.audience)

  return {
    async verifyAccessToken(token: string): Promise<AuthInfo> {
      let payload
      try {
        ;({ payload } = await jwtVerify(token, jwks, {
          issuer: options.issuer,
          audience: options.audience,
        }))
      } catch (error) {
        throw invalidToken(
          error instanceof Error ? error.message : 'Token verification failed',
        )
      }

      // Session JWTs share the signing keys; only OAuth access tokens carry `azp`.
      const clientId = payload['azp']
      if (typeof clientId !== 'string' || !clientId) {
        throw invalidToken('Token is missing an azp claim')
      }
      if (typeof payload.exp !== 'number') {
        throw invalidToken('Token is missing an exp claim')
      }

      return {
        token,
        clientId,
        scopes: readScopes(payload['scope']),
        expiresAt: payload.exp,
        resource,
        extra: {
          subject: payload.sub,
          sessionId: payload['sid'],
          cnf: payload['cnf'],
        },
      }
    },
  }
}
