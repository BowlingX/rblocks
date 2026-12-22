import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'
import type { Pool } from 'pg'
import type { PostGraphileInstance } from 'postgraphile'

import { logger } from '@rblocks/core/logger'

import type { CredentialAuth } from '#pg/pg-settings.js'

import { listenForRevocations } from '#lib/revocation-listener.js'
import { refuseUntrustedUpgrade } from '#lib/trusted-origin.js'
import { graphqlServer } from '#pg/graphql-socket.js'
import { limitGraphqlBody } from '#pg/limit-graphql-body.js'
import { refuseUnauthenticated } from '#pg/refuse-unauthenticated.js'

export interface GraphqlRouteDeps {
  pgl: PostGraphileInstance
  auth: CredentialAuth
  pool: Pool
  upgradeWebSocket?: UpgradeWebSocket
}

export function registerGraphqlRoute(
  app: Hono,
  { pgl, auth, pool, upgradeWebSocket }: GraphqlRouteDeps,
) {
  listenForRevocations(pgl)
  const serv = pgl.createServ((servConfig) => {
    if (!upgradeWebSocket) {
      servConfig.preset!.grafserv!.websockets = false
    }
    return graphqlServer(servConfig, upgradeWebSocket)
  })
  app.use('/api/graphql', refuseUntrustedUpgrade)
  app.post(
    '/api/graphql',
    refuseUnauthenticated(auth, pool),
    limitGraphqlBody(auth, pool),
  )
  const ready = serv.addTo(app).catch((e) => {
    logger.fatal({ err: e }, 'GraphQL server initialization failed')
    throw e
  })
  return { serv, ready }
}
