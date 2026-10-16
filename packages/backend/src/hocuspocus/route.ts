import type { WebSocketLike } from '@hono/node-server'
import type { Hono } from 'hono'
import type { UpgradeWebSocket, WSEvents } from 'hono/ws'

import type { CollabAuthDeps } from './authenticate.js'
import type { CollabContext } from './context.js'
import type { Collaboration } from './instance.js'

import { revalidateSocket } from '../lib/socket-revalidation.js'
import { refuseUntrustedUpgrade } from '../lib/trusted-origin.js'
import { livePermissions } from '../pg/pg-settings.js'
import { resolveCollabContext } from './authenticate.js'

// Resolving costs a JWT verify plus two queries, so the gate hands its result
// to the upgrade handler instead of deriving it twice; keyed by the shared request.
const gatedContexts = new WeakMap<Request, CollabContext>()

export interface CollaborationDeps extends CollabAuthDeps {
  hocuspocus: Collaboration
}

function socketEvents(
  request: Request,
  deps: CollaborationDeps,
): WSEvents<WebSocketLike> {
  const context = gatedContexts.get(request)
  if (!context) {
    throw new Error('collaboration upgrade without a gated context')
  }
  let clientConnection:
    | ReturnType<Collaboration['handleConnection']>
    | undefined
  let stopRevalidating: (() => void) | undefined

  return {
    onOpen(_evt, ws) {
      if (!ws.raw) return
      clientConnection = deps.hocuspocus.handleConnection(
        ws.raw,
        request,
        context,
      )
      stopRevalidating = revalidateSocket(
        ws,
        context.permissions,
        (fresh) =>
          livePermissions(request.headers, deps.auth, deps.pool, fresh),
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
      stopRevalidating?.()
      clientConnection?.handleClose({
        code: evt.code,
        reason: evt.reason,
      })
      clientConnection = undefined
    },
  }
}

export function registerCollaborationRoute(
  app: Hono,
  upgradeWebSocket: UpgradeWebSocket<WebSocketLike>,
  deps: CollaborationDeps,
) {
  app.get(
    '/api/collaboration',
    refuseUntrustedUpgrade,
    async (c, next) => {
      const context = await resolveCollabContext(c.req.raw.headers, deps).catch(
        () => null,
      )
      if (!context) return c.text('Unauthorized', 401)
      gatedContexts.set(c.req.raw, context)
      await next()
    },
    upgradeWebSocket((c) => socketEvents(c.req.raw, deps)),
  )
}
