import type { ServerType } from '@hono/node-server'
import type { WebSocketServer } from 'ws'

import { once } from 'node:events'

export async function closeListener(
  listener: ServerType,
  sockets: WebSocketServer,
) {
  const closed = once(listener, 'close')
  listener.close()
  for (const client of sockets.clients) client.terminate()
  if ('closeAllConnections' in listener) listener.closeAllConnections()
  await closed
}
