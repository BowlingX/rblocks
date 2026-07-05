import { serve, upgradeWebSocket } from '@hono/node-server'
import { Hono } from 'hono'
import { WebSocketServer } from 'ws'

import { createApp } from './app.js'
import { config } from './config.js'
import { registerCollaborationRoute } from './hocuspocus/route.js'
import { shutdownExiftool } from './lib/assets/metadata/exiftool.js'
import { auth } from './lib/auth.js'
import { pgl } from './pg/pgl.js'
import { startWorker } from './worker/run.js'
import { registerWorkerAddJob, releaseWorkerUtils } from './worker/utils.js'

const app = new Hono()
const wss = new WebSocketServer({ noServer: true })

registerCollaborationRoute(app, upgradeWebSocket)

const { ready } = createApp(app, pgl, auth, upgradeWebSocket)

await ready

const runner = await startWorker(config.OWNER_DATABASE_URL)
registerWorkerAddJob(runner.addJob)

const server = serve(
  { fetch: app.fetch, port: 9005, websocket: { server: wss } },
  (info) => {
    console.log(`Listening on http://[${info.address}]:${info.port}`)
  },
)

async function shutdown() {
  server.close()
  await runner.stop()
  await releaseWorkerUtils()
  await shutdownExiftool()
}

if (import.meta.hot) {
  import.meta.hot.on('vite:beforeFullReload', async () => {
    await shutdown()
  })

  import.meta.hot.dispose(async () => {
    await shutdown()
  })
}
