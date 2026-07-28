import type { WebSocketLike } from '@hono/node-server'
import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'

import { auth } from '#lib/auth.js'

import type { CollabContext } from './context.js'

import { pool } from '../pg/pool.js'
import { resolveCollabContext } from './authenticate.js'
import { hocuspocus } from './instance.js'

// Resolving costs a JWT verify plus two queries, so the gate hands its result
// to the upgrade handler instead of deriving it twice; keyed by the shared request.
const gatedContexts = new WeakMap<Request, CollabContext>()

export function registerCollaborationRoute(
  app: Hono,
  upgradeWebSocket: UpgradeWebSocket<WebSocketLike>,
) {
  app.get(
    '/api/collaboration',
    async (c, next) => {
      const context = await resolveCollabContext(c.req.raw.headers, {
        auth,
        pool,
      }).catch(() => null)
      if (!context) return c.text('Unauthorized', 401)
      gatedContexts.set(c.req.raw, context)
      await next()
    },
    upgradeWebSocket((c) => {
      const context = gatedContexts.get(c.req.raw)
      if (!context) {
        throw new Error('collaboration upgrade without a gated context')
      }
      let clientConnection:
        | ReturnType<typeof hocuspocus.handleConnection>
        | undefined

      return {
        onOpen(_evt, ws) {
          if (!ws.raw) return
          clientConnection = hocuspocus.handleConnection(
            ws.raw,
            c.req.raw,
            context,
          )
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
