import { WebSocket as NodeWebSocket } from 'ws'

import type { BackendCredential } from '#auth/backend-token.js'

/**
 * A Node client can set upgrade headers, so the credential rides the upgrade request
 * rather than Hocuspocus's post-upgrade token channel: the pre-upgrade gate needs it.
 * Every (re)connect constructs a socket, so each signs its own proof.
 */
export function dpopWebSocket(
  Base: typeof NodeWebSocket,
  credential: BackendCredential,
) {
  const BaseCtor = Base as unknown as new (...args: unknown[]) => object
  return class DpopWebSocket extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, { headers: credential.headers('GET', url) })
    }
  } as unknown as typeof NodeWebSocket
}
