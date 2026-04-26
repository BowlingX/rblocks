import type { NodeWebSocket } from '@hono/node-ws'
import type { Hono } from 'hono'

import { hocuspocus } from './instance.js'

export function registerCollaborationRoute(
  app: Hono,
  upgradeWebSocket: NodeWebSocket['upgradeWebSocket'],
) {
  app.get(
    '/api/collaboration',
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
