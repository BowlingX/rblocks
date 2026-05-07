import { serve } from '@hono/node-server'
import { createNodeWebSocket } from '@hono/node-ws'
import { Hono } from 'hono'

import { createApp } from './app.js'
import { registerCollaborationRoute } from './hocuspocus/route.js'
import { auth } from './lib/auth.js'
import { pgl } from './pg/pgl.js'
import { startWorker } from './worker/run.js'

const app = new Hono()
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })

registerCollaborationRoute(app, upgradeWebSocket)

const { ready } = createApp(app, pgl, auth, upgradeWebSocket)

await ready

const runner = await startWorker(process.env['OWNER_DATABASE_URL']!)

const server = serve({ fetch: app.fetch, port: 9005 }, (info) => {
  console.log(`Listening on http://[${info.address}]:${info.port}`)
})

injectWebSocket(server)

async function shutdown() {
  await runner.stop()
  server.close()
}

if (import.meta.hot) {
  import.meta.hot.on('vite:beforeFullReload', async () => {
    await shutdown()
  })

  import.meta.hot.dispose(async () => {
    await shutdown()
  })
}
