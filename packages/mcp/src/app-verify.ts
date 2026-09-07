import type { McpAppOptions } from './tools/render/app-options.js'

import {
  NONCE_TTL_MS,
  previewNonceAudience,
  verifyPreviewNonce,
} from './tools/render/nonce.js'

function singleUse(now: () => number) {
  const consumed = new Map<string, number>()
  return (nonce: string) => {
    const at = now()
    for (const [used, expiresAt] of consumed) {
      if (expiresAt <= at) consumed.delete(used)
    }
    if (consumed.has(nonce)) return false
    consumed.set(nonce, at + NONCE_TTL_MS)
    return true
  }
}

/** Mount at `app.verifyPath` on the app origin: answers the preview app's nonce check without authentication. */
export function createMcpAppVerifyHandler(
  app: Pick<McpAppOptions, 'secret' | 'url' | 'verifyPath'>,
  now: () => number = Date.now,
) {
  const audience = previewNonceAudience(new URL(app.url).origin, app.verifyPath)
  const firstUse = singleUse(now)
  return (request: Request) => {
    const nonce = new URL(request.url).searchParams.get('n') ?? ''
    const ok =
      verifyPreviewNonce(app.secret, audience, nonce, now()) && firstUse(nonce)
    return new Response(null, {
      status: ok ? 204 : 403,
      headers: {
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      },
    })
  }
}
