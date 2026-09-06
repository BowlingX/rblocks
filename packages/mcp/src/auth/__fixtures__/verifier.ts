import type { OAuthTokenVerifier } from '@modelcontextprotocol/server'

import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server'
import { vi } from 'vitest'

import { RESOURCE } from '#__fixtures__/handler.js'

/** Resolves each listed token to its scopes; any other token is rejected as invalid. */
export function stubVerifier(
  scopesByToken: Record<string, readonly string[]>,
): OAuthTokenVerifier {
  const verifyAccessToken = vi.fn<OAuthTokenVerifier['verifyAccessToken']>()
  const when = vi.when(verifyAccessToken, {
    onUnmatched: () =>
      Promise.reject(
        new OAuthError(OAuthErrorCode.InvalidToken, 'Unknown token'),
      ),
  })
  for (const [token, scopes] of Object.entries(scopesByToken)) {
    when.calledWith(token).thenResolve({
      token,
      clientId: 'test-client',
      scopes: [...scopes],
      expiresAt: Math.floor(Date.now() / 1000) + 300,
      resource: new URL(RESOURCE),
    })
  }
  return { verifyAccessToken }
}
