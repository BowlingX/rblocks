import pg, { type PoolClient } from 'pg'
import { Hono } from 'hono'
import { postgraphile } from 'postgraphile'
import { testUtils } from 'better-auth/plugins'
import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import { print } from 'postgraphile/graphql'
import { afterAll, beforeAll } from 'vitest'
import { createAuth } from '#lib/auth.js'
import { createPreset } from '#pg/graphile-config.js'
import { createApp } from '#app.js'

const DB_ROLE_ANON = process.env['DB_ROLE_ANON'] ?? 'app_anon'
const DB_ROLE_USER = process.env['DB_ROLE_USER'] ?? 'app_user'

function createTestAuth(pool: pg.Pool) {
  return createAuth(pool, [testUtils()])
}

type TestAuth = ReturnType<typeof createTestAuth>

interface TestContext {
  pool: pg.Pool
  authPool: pg.Pool
  auth: TestAuth
  testHelpers: Awaited<TestAuth['$context']>['test']
  app: Hono
  pgl: ReturnType<typeof postgraphile>
}

let ctx: TestContext | null = null

export function setup() {
  beforeAll(async () => {
    const pool = getDbPool()
    const authPool = new pg.Pool({
      connectionString: process.env['DATABASE_URL'],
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
