import { WebSocket as NodeWebSocket } from 'ws'

/**
 * Browsers can't set headers on a websocket upgrade, so the editor
 * authenticates by cookie. A Node client can, which is why the collaboration
 * endpoint reads the bearer from the upgrade request rather than Hocuspocus's
 * own post-upgrade token channel — the pre-upgrade gate needs to see it too.
 */
export function bearerWebSocket(
  Base: typeof NodeWebSocket,
  token: string,
): typeof NodeWebSocket {
  const BaseCtor = Base as unknown as new (...args: unknown[]) => object
  return class BearerWebSocket extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, {
        headers: { authorization: `Bearer ${token}` },
      })
    }
  } as unknown as typeof NodeWebSocket
}
