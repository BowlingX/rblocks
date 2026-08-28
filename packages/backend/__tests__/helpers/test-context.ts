import type { Hono } from 'hono'
import type { Pool } from 'pg'
import type { postgraphile } from 'postgraphile'

import { testUtils } from 'better-auth/plugins'

import { createAuth } from '#lib/auth.js'

export function createTestAuth(pool: Pool) {
  return createAuth(pool, { plugins: [testUtils()] })
}

type TestAuth = ReturnType<typeof createTestAuth>

export interface TestContext {
  pool: Pool
  authPool: Pool
  auth: TestAuth
  testHelpers: Awaited<TestAuth['$context']>['test']
  app: Hono
  pgl: ReturnType<typeof postgraphile>
}

let ctx: TestContext | null = null

export function setCtx(next: TestContext | null): void {
  ctx = next
}

export function peekCtx(): TestContext | null {
  return ctx
}

export function getCtx(): TestContext {
  if (!ctx) throw new Error('Test context not initialized — call setup()')
  return ctx
}
