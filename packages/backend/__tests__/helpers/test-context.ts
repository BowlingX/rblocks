import type { WebSocketLike } from '@hono/node-server'
import type { UpgradeWebSocket } from 'hono/ws'
import type { PoolConfig } from 'pg'

import { testUtils } from 'better-auth/plugins'
import { Hono } from 'hono'
import { Pool } from 'pg'
import { postgraphile } from 'postgraphile'

import { createApp } from '#app.js'
import { config } from '#config.js'
import {
  createCollaboration,
  destroyCollaboration,
} from '#hocuspocus/instance.js'
import { registerCollaborationRoute } from '#hocuspocus/route.js'
import { createAuth } from '#lib/auth.js'
import { createPreset } from '#pg/graphile-config.js'

import { releasePostgraphile, settle } from './teardown.js'

function openPool(
  stack: AsyncDisposableStack,
  label: string,
  options: PoolConfig,
) {
  return stack.adopt(
    new Pool({ connectionString: config.DATABASE_URL, ...options }),
    (pool) => settle(`${label} end`, () => pool.end()),
  )
}

interface TestRuntimeOptions {
  pool?: Pool
  upgradeWebSocket?: UpgradeWebSocket<WebSocketLike>
}

/** Boots an app against the database; everything it opens is released through `stack`. */
export async function createTestRuntime(
  stack: AsyncDisposableStack,
  options: TestRuntimeOptions = {},
) {
  const pool = options.pool ?? openPool(stack, 'app pool', { max: 5 })
  const authPool = openPool(stack, 'auth pool', {
    options: '-c search_path=app_auth',
    max: 3,
  })
  const auth = createAuth(authPool, { plugins: [testUtils()] })
  const pgl = stack.adopt(
    postgraphile(createPreset(pool, auth, authPool)),
    releasePostgraphile,
  )

  const hocuspocus = stack.adopt(
    createCollaboration(pool),
    destroyCollaboration,
  )

  const app = new Hono()
  const { upgradeWebSocket } = options
  if (upgradeWebSocket) {
    registerCollaborationRoute(app, upgradeWebSocket, {
      auth,
      pool,
      hocuspocus,
    })
  }
  const { ready } = createApp(app, { pgl, auth, pool, upgradeWebSocket })
  await ready

  const { test: testHelpers } = await auth.$context
  return { pool, authPool, auth, testHelpers, app, pgl, hocuspocus }
}

type TestContext = Awaited<ReturnType<typeof createTestRuntime>>

let ctx: TestContext | null = null

export function setCtx(next: TestContext | null): void {
  ctx = next
}

export function getCtx(): TestContext {
  if (!ctx) throw new Error('Test context not initialized; call setup()')
  return ctx
}
