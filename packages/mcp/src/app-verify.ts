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

/** Mount at `MCP_APP_VERIFY_PATH` on the app origin: answers the preview app's nonce check without authentication. */
export function createMcpAppVerifyHandler(
  secret: string,
  appOrigin: string,
  now: () => number = Date.now,
) {
  const audience = previewNonceAudience(appOrigin)
  const firstUse = singleUse(now)
  return (request: Request) => {
    const nonce = new URL(request.url).searchParams.get('n') ?? ''
    const ok =
      verifyPreviewNonce(secret, audience, nonce, now()) && firstUse(nonce)
    return new Response(null, {
      status: ok ? 204 : 403,
      headers: {
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      },
    })
  }
}
