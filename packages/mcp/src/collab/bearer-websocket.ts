import { WebSocket as NodeWebSocket } from 'ws'

/**
 * A Node client can set upgrade headers, so the bearer rides the upgrade request
 * rather than Hocuspocus's post-upgrade token channel: the pre-upgrade gate needs it.
 */
export function bearerWebSocket(Base: typeof NodeWebSocket, token: string) {
  const BaseCtor = Base as unknown as new (...args: unknown[]) => object
  return class BearerWebSocket extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, {
        headers: { authorization: `Bearer ${token}` },
      })
    }
  } as unknown as typeof NodeWebSocket
}
