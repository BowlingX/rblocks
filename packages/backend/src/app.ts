import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'
import type { PostGraphileInstance } from 'postgraphile'

import { cors } from 'hono/cors'
import { grafserv } from 'postgraphile/grafserv/hono/v4'

import { config } from './config.js'

export function createApp(
  app: Hono,
  pgl: PostGraphileInstance,
  auth: { handler: (req: Request) => Response | Promise<Response> },
  upgradeWebSocket?: UpgradeWebSocket,
) {
  app.use(
    '/api/*',
    cors({
      origin: [...config.TRUSTED_ORIGINS],
      credentials: true,
    }),
  )

  app.on(['POST', 'GET'], '/api/auth/*', (c) => {
    return auth.handler(c.req.raw)
  })

  const serv = pgl.createServ((servConfig) => {
    if (!upgradeWebSocket) {
      servConfig.preset!.grafserv!.websockets = false
    }
    return grafserv(servConfig, upgradeWebSocket)
  })

  const ready = serv.addTo(app).catch((e) => {
    console.error(e)
    process.exit(1)
  })

  return { serv, ready }
}
