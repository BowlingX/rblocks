import type { WebSocketLike } from '@hono/node-server'
import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'

import type { CollabAuthDeps } from './authenticate.js'
import type { CollabContext } from './context.js'
import type { Collaboration } from './instance.js'

import { resolveCollabContext } from './authenticate.js'

// Resolving costs a JWT verify plus two queries, so the gate hands its result
// to the upgrade handler instead of deriving it twice; keyed by the shared request.
const gatedContexts = new WeakMap<Request, CollabContext>()

export interface CollaborationDeps extends CollabAuthDeps {
  hocuspocus: Collaboration
}

export function registerCollaborationRoute(
  app: Hono,
  upgradeWebSocket: UpgradeWebSocket<WebSocketLike>,
  deps: CollaborationDeps,
) {
  const { hocuspocus } = deps
  app.get(
    '/api/collaboration',
    async (c, next) => {
      const context = await resolveCollabContext(c.req.raw.headers, deps).catch(
        () => null,
      )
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
        | ReturnType<Collaboration['handleConnection']>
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
