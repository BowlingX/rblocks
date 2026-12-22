import type { Context } from 'hono'
import type { UpgradeWebSocket, WSContext } from 'hono/ws'
import type { GrafservConfig } from 'postgraphile/grafserv'

import { logger } from '@rblocks/core/logger'
import {
  CloseCode,
  GRAPHQL_TRANSPORT_WS_PROTOCOL,
  makeServer,
} from 'graphql-ws'
import { makeGraphQLWSConfig } from 'postgraphile/grafserv'
import { HonoGrafserv } from 'postgraphile/grafserv/hono/v4'

import { MAX_BODY_BYTES } from '#lib/body-limit.js'

type GraphqlWsServer = ReturnType<typeof makeServer>

function socketEvents(server: GraphqlWsServer, request: Context['req']) {
  let receive: ((message: string) => Promise<void>) | undefined
  let closed: ReturnType<GraphqlWsServer['opened']> | undefined

  return {
    onOpen(_event: Event, ws: WSContext) {
      closed = server.opened(
        {
          protocol: ws.protocol ?? GRAPHQL_TRANSPORT_WS_PROTOCOL,
          send: (data) => ws.send(data),
          close: (code, reason) => ws.close(code, reason),
          onMessage: (callback) => {
            receive = callback
          },
        },
        { socket: ws, request },
      )
    },
    async onMessage({ data }: MessageEvent, ws: WSContext) {
      if (typeof data !== 'string' || data.length > MAX_BODY_BYTES) {
        ws.close(CloseCode.BadRequest, 'Invalid message received')
        return
      }
      try {
        await receive?.(data)
      } catch (error) {
        logger.warn(
          { err: error, component: 'graphql' },
          'Closed a socket whose message could not be handled',
        )
        ws.close(CloseCode.BadRequest, 'Invalid message received')
      }
    },
    async onClose({ code, reason }: CloseEvent) {
      try {
        await closed?.(code, reason)
      } catch (error) {
        logger.warn(
          { err: error, component: 'graphql' },
          'Ending the subscriptions of a closed socket failed',
        )
      }
    },
  }
}

/** Serves GraphQL sockets itself: the inherited handler drops the promise of each message, so one that fails would end the process. */
class GraphqlServer extends HonoGrafserv {
  override makeWsHandler(upgradeWebSocket: UpgradeWebSocket) {
    const server = makeServer(makeGraphQLWSConfig(this))
    return upgradeWebSocket((c) => socketEvents(server, c.req))
  }
}

export const graphqlServer = (
  config: GrafservConfig,
  upgradeWebSocket?: UpgradeWebSocket,
) => new GraphqlServer(config, upgradeWebSocket)
