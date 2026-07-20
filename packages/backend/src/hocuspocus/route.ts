import type { WebSocketLike } from '@hono/node-server'
import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'

import { auth } from '#lib/auth.js'

import { hocuspocus } from './instance.js'

export function registerCollaborationRoute(
  app: Hono,
  upgradeWebSocket: UpgradeWebSocket<WebSocketLike>,
) {
  app.get(
    '/api/collaboration',
    async (c, next) => {
      const session = await auth.api.getSession({ headers: c.req.raw.headers })
      if (!session) return c.text('Unauthorized', 401)
      await next()
    },
    upgradeWebSocket((c) => {
      let clientConnection:
        | ReturnType<typeof hocuspocus.handleConnection>
        | undefined

      return {
        onOpen(_evt, ws) {
          if (!ws.raw) return
          clientConnection = hocuspocus.handleConnection(ws.raw, c.req.raw)
        },
        onMessage(evt) {
          if (!clientConnection) return
          const { data } = evt
          if (data instanceof ArrayBuffer) {
            clientConnection.handleMessage(new Uint8Array(data))
          }
        },
        onClose(evt) {
          clientConnection?.handleClose({
            code: evt.code,
            reason: evt.reason,
          })
          clientConnection = undefined
        },
      }
    }),
  )
}
