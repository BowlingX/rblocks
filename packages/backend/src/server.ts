import { serve, upgradeWebSocket } from '@hono/node-server'
import { Hono } from 'hono'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:https'
import { WebSocketServer } from 'ws'

import { createApp } from './app.js'
import { config } from './config.js'
import { destroyCollaboration } from './hocuspocus/instance.js'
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

async function httpsOptions() {
  const { HTTPS_KEY_FILE, HTTPS_CERT_FILE } = config
  if (!HTTPS_KEY_FILE || !HTTPS_CERT_FILE) return null
  const [key, cert] = await Promise.all([
    readFile(HTTPS_KEY_FILE),
    readFile(HTTPS_CERT_FILE),
  ])
  return { createServer, serverOptions: { key, cert } }
}

const https = await httpsOptions()
const options = { fetch: app.fetch, port: 9005, websocket: { server: wss } }

const server = serve(https ? { ...options, ...https } : options, (info) => {
  const scheme = https ? 'https' : 'http'
  console.log(`Listening on ${scheme}://[${info.address}]:${info.port}`)
})

let shutdownPromise: Promise<void> | undefined

function shutdown() {
  shutdownPromise ??= (async () => {
    server.close()
    await destroyCollaboration()
    await runner.stop()
    await releaseWorkerUtils()
    await shutdownExiftool()
  })()
  return shutdownPromise
}

const shutdownSignals = [
  'SIGTERM',
  'SIGINT',
  'SIGHUP',
  'SIGUSR2',
  'SIGABRT',
] as const

if (import.meta.hot) {
  import.meta.hot.on('vite:beforeFullReload', async () => {
    await shutdown()
  })

  import.meta.hot.dispose(async () => {
    await shutdown()
  })
} else {
  for (const signal of shutdownSignals) {
    process.on(signal, onShutdownSignal)
  }
}

function onShutdownSignal(signal: NodeJS.Signals) {
  if (shutdownPromise) {
    process.exit(1)
  }
  console.log(`Received ${signal}, shutting down gracefully`)
  shutdown().then(
    () => process.exit(0),
    (error) => {
      console.error(error)
      process.exit(1)
    },
  )
}
