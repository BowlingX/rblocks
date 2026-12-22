import 'zod/compile'
import { serve, upgradeWebSocket } from '@hono/node-server'
import { logger } from '@rblocks/core/logger'
import { Hono } from 'hono'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:https'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocketServer } from 'ws'

import { createApp } from '#app.js'
import { config } from '#config.js'
import {
  createCollaboration,
  destroyCollaboration,
} from '#hocuspocus/instance.js'
import { registerCollaborationRoute } from '#hocuspocus/route.js'
import { shutdownExiftool } from '#lib/assets/metadata/exiftool.js'
import { createAuth } from '#lib/auth.js'
import { MAX_SOCKET_MESSAGE_BYTES } from '#lib/body-limit.js'
import { closeListener } from '#lib/close-listener.js'
import { createRateLimitStorage } from '#lib/rate-limit-storage.js'
import { shutdownTelemetry } from '#observability/instrumentation.js'
import { requestLogging } from '#observability/request.js'
import { createPgl, releaseDatabase } from '#pg/pgl.js'
import { authPool, pool } from '#pg/pool.js'
import { startWorker } from '#worker/run.js'
import { registerWorkerAddJob, releaseWorkerUtils } from '#worker/utils.js'

const resources = new AsyncDisposableStack()
const rateLimit =
  config.REDIS_URL && config.AUTH_RATE_LIMIT !== false
    ? resources.adopt(createRateLimitStorage(config.REDIS_URL), ({ client }) =>
        client.disconnect(),
      )
    : undefined
const auth = createAuth(authPool, { rateLimitStorage: rateLimit?.storage })
await auth.$context
const pgl = resources.adopt(createPgl(auth), releaseDatabase)
const hocuspocus = resources.adopt(
  createCollaboration(pool),
  destroyCollaboration,
)

const app = new Hono()
app.use('*', requestLogging)
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_SOCKET_MESSAGE_BYTES,
})

registerCollaborationRoute(app, upgradeWebSocket, { auth, pool, hocuspocus })

const { ready } = createApp(app, { pgl, auth, pool, upgradeWebSocket })
await ready

resources.defer(shutdownExiftool)
resources.defer(releaseWorkerUtils)
const runner = resources.adopt(
  await startWorker(config.OWNER_DATABASE_URL, hocuspocus),
  (worker) => worker.stop(),
)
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
const options = {
  fetch: app.fetch,
  port: config.PORT,
  websocket: { server: wss },
}

resources.adopt(
  serve(https ? { ...options, ...https } : options, (info) => {
    const scheme = https ? 'https' : 'http'
    logger.info(
      {
        version: config.RBLOCKS_VERSION,
        url: `${scheme}://[${info.address}]:${info.port}`,
      },
      'Server listening',
    )
  }),
  (listener) => closeListener(listener, wss),
)

let shutdownPromise: Promise<void> | undefined

function shutdown() {
  return (shutdownPromise ??= resources.disposeAsync())
}

const shutdownSignals = [
  'SIGTERM',
  'SIGINT',
  'SIGHUP',
  'SIGUSR2',
  'SIGABRT',
] as const

function onShutdownSignal(signal: NodeJS.Signals) {
  if (shutdownPromise) return
  logger.info({ signal }, 'Shutting down gracefully')
  shutdown()
    .then(shutdownTelemetry)
    .then(
      () => process.exit(0),
      (error) => {
        logger.error({ err: error }, 'Shutdown failed')
        void shutdownTelemetry().finally(() => process.exit(1))
      },
    )
}

const signals = import.meta.hot
  ? shutdownSignals.filter((signal) => signal !== 'SIGTERM')
  : shutdownSignals

for (const signal of signals) process.on(signal, onShutdownSignal)

function onUnhandledRejection(error: unknown) {
  logger.error({ err: error, component: 'process' }, 'Unhandled rejection')
}

process.on('unhandledRejection', onUnhandledRejection)

/**
 * vite-node awaits this listener before re-running the entry, so a teardown that
 * never settles leaves the process alive with nothing listening. Waiting for a
 * pool to drain or a socket to close is exactly that risk, so the reload goes
 * ahead regardless and the port is already free by then.
 */
const HMR_TEARDOWN_TIMEOUT = 5_000

import.meta.hot?.on('vite:beforeFullReload', async () => {
  for (const signal of signals) process.off(signal, onShutdownSignal)
  process.off('unhandledRejection', onUnhandledRejection)
  const settled = shutdown().then(
    () => true,
    (error: unknown) => {
      logger.error({ err: error }, 'Reload teardown failed')
      return true
    },
  )
  if (!(await Promise.race([settled, delay(HMR_TEARDOWN_TIMEOUT, false)]))) {
    logger.warn('Shutdown did not finish in time, reloading anyway')
  }
})
