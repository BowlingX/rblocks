import { Database } from '@hocuspocus/extension-database'
import { Hocuspocus } from '@hocuspocus/server'
import { serve } from '@hono/node-server'
import { createNodeWebSocket } from '@hono/node-ws'
import { Hono } from 'hono'

import { createApp } from './app.js'
import { auth } from './lib/auth.js'
import { pgl } from './pg/pgl.js'
import { pool } from './pg/pool.js'
import { startWorker } from './worker/run.js'

async function fetchDocumentState(id: string): Promise<Buffer | null> {
  const result = await pool.query(
    'select data from app_public.document WHERE id = $1',
    [id],
  )
  return result.rows[0]?.data ?? null
}

async function storeDocumentState(id: string, state: Buffer): Promise<void> {
  await pool.query(
    `insert into app_public.document (id, data, created_at)
     values ($1, $2, now())
     on conflict (id)
     do update set data = $2, updated_at = now()`,
    [id, state],
  )
}

const hocuspocus = new Hocuspocus({
  extensions: [
    new Database({
      fetch: ({ documentName }) => fetchDocumentState(documentName),
      store: async ({ documentName, state }) => {
        await storeDocumentState(documentName, state)
      },
    }),
  ],
})

const app = new Hono()
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })

app.get(
  '/collaboration',
  upgradeWebSocket((c) => ({
    onOpen(_evt, ws) {
      if (ws.raw) {
        hocuspocus.handleConnection(ws.raw, c.req.raw as never)
      }
    },
  })),
)

const { ready } = createApp(app, pgl, auth, upgradeWebSocket)

await ready

const runner = await startWorker(process.env['OWNER_DATABASE_URL']!)

const server = serve({ fetch: app.fetch, port: 9000 }, (info) => {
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
