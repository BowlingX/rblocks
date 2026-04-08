import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'
import { grafserv } from 'postgraphile/grafserv/hono/v4'
import type { PostGraphileInstance } from 'postgraphile'

export function createApp(
  app: Hono,
  pgl: PostGraphileInstance,
  auth: { handler: (req: Request) => Response | Promise<Response> },
  upgradeWebSocket?: UpgradeWebSocket,
) {
  app.on(['POST', 'GET'], '/api/auth/*', (c) => {
    return auth.handler(c.req.raw)
  })

  const serv = pgl.createServ((config) => {
    if (!upgradeWebSocket && config.preset?.grafserv) {
      config.preset.grafserv.websockets = false
    }
    return grafserv(config, upgradeWebSocket)
  })

  const ready = serv.addTo(app).catch((e) => {
    console.error(e)
    process.exit(1)
  })

  return { serv, ready }
}
