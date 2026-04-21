import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { testUtils } from 'better-auth/plugins'
import { Hono } from 'hono'
import { Pool, type PoolClient } from 'pg'
import { postgraphile } from 'postgraphile'
import { print } from 'postgraphile/graphql'
import { afterAll, beforeAll } from 'vitest'

import { createApp } from '#app.js'
import { config } from '#config.js'
import { createAuth } from '#lib/auth.js'
import { createPreset } from '#pg/graphile-config.js'

const DB_ROLE_ANON = config.DB_ROLE_ANON
const DB_ROLE_USER = config.DB_ROLE_USER

function createTestAuth(pool: Pool) {
  return createAuth(pool, [testUtils()])
}

type TestAuth = ReturnType<typeof createTestAuth>

interface TestContext {
  pool: Pool
  authPool: Pool
  auth: TestAuth
  testHelpers: Awaited<TestAuth['$context']>['test']
  app: Hono
  pgl: ReturnType<typeof postgraphile>
}

let ctx: TestContext | null = null

export function setup() {
  beforeAll(async () => {
    const pool = getDbPool()
    const authPool = new Pool({
      connectionString: config.DATABASE_URL,
      options: '-c search_path=app_auth',
    })
    const auth = createTestAuth(authPool)
    const preset = createPreset(pool, auth)
    const pgl = postgraphile(preset)

    const app = new Hono()
    const { ready } = createApp(app, pgl, auth)
    await ready

    const { test: testHelpers } = await auth.$context
    ctx = { pool, authPool, auth, testHelpers, app, pgl }
  })

  afterAll(async () => {
    if (ctx) {
      await ctx.pgl.release()
      await ctx.authPool.end()
      ctx = null
    }
  })
}

function getCtx() {
  if (!ctx) throw new Error('Test context not initialized — call setup()')
  return ctx
}

export async function createTestUser(
  email = 'test@example.com',
  password = 'test-password-123',
  name = 'Test User',
) {
  const { auth } = getCtx()
  const response = await auth.api.signUpEmail({
    body: { email, password, name },
  })
  return response.user
}

export async function setUserRole(userId: string, role: string) {
  const { authPool } = getCtx()
  await authPool.query(`update "user" set role = $1 where id = $2`, [
    role,
    userId,
  ])
}

export function loginTestUser(userId: string) {
  const { testHelpers } = getCtx()
  return testHelpers.login({ userId })
}

export async function runGraphQLQuery<TData, TVariables>(args: {
  query: TypedDocumentNode<TData, TVariables>
  variables?: TVariables
  headers?: Headers | Record<string, string>
}): Promise<{ data?: TData; errors?: unknown[] }>
export async function runGraphQLQuery(args: {
  query: string
  variables?: Record<string, unknown>
  headers?: Headers | Record<string, string>
}): Promise<{ data?: Record<string, unknown>; errors?: unknown[] }>
export async function runGraphQLQuery(args: {
  query: TypedDocumentNode | string
  variables?: Record<string, unknown>
  headers?: Headers | Record<string, string>
}): Promise<{ data?: unknown; errors?: unknown[] }> {
  getCtx()

  const reqHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (args.headers) {
    if (args.headers instanceof Headers) {
      args.headers.forEach((value, key) => {
        reqHeaders[key] = value
      })
    } else {
      Object.assign(reqHeaders, args.headers)
    }
  }

  const queryString =
    typeof args.query === 'string' ? args.query : print(args.query)

  const res = await ctx!.app.request('/api/graphql', {
    method: 'POST',
    headers: reqHeaders,
    body: JSON.stringify({
      query: queryString,
      variables: args.variables,
    }),
  })

  return res.json() as Promise<{ data?: unknown; errors?: unknown[] }>
}

export function runAuthenticatedGraphQLQuery<TData, TVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  headers: Headers | Record<string, string>,
  variables?: TVariables,
) {
  return runGraphQLQuery({ query, variables, headers })
}

export function runAnonymousGraphQLQuery<TData, TVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
) {
  return runGraphQLQuery({ query, variables })
}

export async function becomeUser(
  client: PoolClient,
  userId = 'test-user-id-000',
  email = 'test@example.com',
  name = 'Test User',
  role = 'user',
) {
  await client.query(
    `INSERT INTO app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, true, $4, now(), now())
     ON CONFLICT (id) DO NOTHING`,
    [userId, name, email, role],
  )
  await client.query(
    `SELECT set_config('role', $1::text, true),
            set_config('jwt.claims.user_id', $2::text, true),
            set_config('jwt.claims.email', $3::text, true),
            set_config('jwt.claims.name', $4::text, true),
            set_config('jwt.claims.role', $5::text, true)`,
    [DB_ROLE_USER, userId, email, name, role],
  )
}

export async function becomeAnonymous(client: PoolClient) {
  await client.query(`SELECT set_config('role', $1::text, true)`, [
    DB_ROLE_ANON,
  ])
}

export async function withRootDb<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const pool = getDbPool()
  const client = await pool.connect()
  await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE;')
  try {
    return await fn(client)
  } finally {
    await client.query('ROLLBACK;')
    await client.query('RESET ALL;')
    client.release()
  }
}

export async function withUser<T>(
  fn: (client: PoolClient, userId: string) => Promise<T>,
  userId = 'test-user-id-000',
) {
  return withRootDb(async (client) => {
    await becomeUser(client, userId)
    return fn(client, userId)
  })
}

export async function withAnonymous<T>(fn: (client: PoolClient) => Promise<T>) {
  return withRootDb(async (client) => {
    await becomeAnonymous(client)
    return fn(client)
  })
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMBEDDED_UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const LTREE_ID_SEGMENT_RE =
  /[0-9a-f]{8}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{12}/g

export function sanitize<T>(data: T): T {
  if (Array.isArray(data)) {
    return data.map(sanitize) as T
  }
  if (data && typeof data === 'object') {
    const result = { ...data } as Record<string, unknown>
    for (const key in result) {
      const value = result[key]
      if (typeof value === 'string') {
        if (UUID_RE.test(value)) {
          result[key] = '[uuid]'
        } else if (key === 'path') {
          result[key] = value.replace(LTREE_ID_SEGMENT_RE, '[uuid]')
        } else if (key === 'id' || key === 'slotName') {
          result[key] = value.replace(EMBEDDED_UUID_RE, '[uuid]')
        } else {
          result[key] = value
        }
      } else {
        result[key] = sanitize(value)
      }
    }
    return result as T
  }
  return data
}
