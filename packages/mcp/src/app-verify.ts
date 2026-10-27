import type { McpAppOptions } from './tools/render/app-options.js'

import { createMemoryOnceStore, type OnceStore } from './stores/once-store.js'
import {
  NONCE_TTL_MS,
  previewNonceAudience,
  verifyPreviewNonce,
} from './tools/render/nonce.js'

interface McpAppVerifyOptions {
  /** The endpoint's `stores.once`, so a nonce is accepted once across instances. */
  once?: OnceStore
  now?: () => number
}

/** Mount at `app.verifyPath` on the app origin: answers the preview app's nonce check without authentication. */
export function createMcpAppVerifyHandler(
  app: Pick<McpAppOptions, 'secret' | 'url' | 'verifyPath'>,
  {
    now = Date.now,
    once = createMemoryOnceStore(now),
  }: McpAppVerifyOptions = {},
) {
  const audience = previewNonceAudience(new URL(app.url).origin, app.verifyPath)
  return async (request: Request) => {
    const nonce = new URL(request.url).searchParams.get('n') ?? ''
    const ok =
      verifyPreviewNonce(app.secret, audience, nonce, now()) &&
      (await once.claim(`nonce:${nonce}`, NONCE_TTL_MS))
    return new Response(null, {
      status: ok ? 204 : 403,
      headers: {
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      },
    })
  }
}
