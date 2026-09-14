import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { Hono } from 'hono'
import { randomUUID } from 'node:crypto'
import { Pool, type PoolClient } from 'pg'
import { postgraphile } from 'postgraphile'
import { print } from 'postgraphile/graphql'
import { afterAll, beforeAll, expect } from 'vitest'

import { createApp } from '#app.js'
import { config } from '#config.js'
import { permissionsForRole } from '#lib/permissions.js'
import { createPreset } from '#pg/graphile-config.js'

import {
  bearerHeaders,
  createTestOAuthClient,
  fetchClientCredentialsToken,
} from './oauth.js'
import { releasePostgraphile, settle } from './teardown.js'
import { createTestAuth, getCtx, peekCtx, setCtx } from './test-context.js'

const DB_ROLE_ANON = config.DB_ROLE_ANON
const DB_ROLE_USER = config.DB_ROLE_USER

export function setup() {
  beforeAll(async () => {
    const pool = getDbPool()
    const authPool = new Pool({
      connectionString: config.DATABASE_URL,
      options: '-c search_path=app_auth',
      max: 3,
    })
    const auth = createTestAuth(authPool)
    const preset = createPreset(pool, auth, authPool)
    const pgl = postgraphile(preset)

    const app = new Hono()
    const { ready } = createApp(app, pgl, auth)
    await ready

    const { test: testHelpers } = await auth.$context
    setCtx({ pool, authPool, auth, testHelpers, app, pgl })
  })

  afterAll(async () => {
    const current = peekCtx()
    if (!current) return
    try {
      await releasePostgraphile(current.pgl)
    } finally {
      setCtx(null)
      const { pool: singletonPool, authPool: singletonAuthPool } =
        await import('#pg/pool.js')
      await Promise.all([
        settle('auth pool end', () => current.authPool.end()),
        settle('singleton app pool end', () => singletonPool.end()),
        settle('singleton auth pool end', () => singletonAuthPool.end()),
      ])
    }
  })
}

export function getTestApp() {
  return getCtx().app
}

export function getTestAuth() {
  return getCtx().auth
}

export function getAuthPool() {
  return getCtx().authPool
}

export function uniqueId(prefix: string): string {
  return `${prefix}-${randomUUID()}`
}

export function authedPost(headers: Headers, path: string, body: unknown) {
  return getTestApp().request(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...Object.fromEntries(headers.entries()),
    },
    body: JSON.stringify(body),
  })
}

export async function createTestUser(
  email = 'test@example.com',
  password = 'test-password-123',
  name = 'Test User',
) {
  const { auth } = getCtx()
  const { user } = await auth.api.createUser({
    body: { email, password, name },
  })
  return user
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

export async function revokeUserSessions(userId: string) {
  const { authPool } = getCtx()
  await authPool.query(`delete from "session" where "userId" = $1`, [userId])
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
  const { app } = getCtx()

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

  const res = await app.request('/api/graphql', {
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

export function firstAssetNode<TNode>(result: {
  errors?: unknown[]
  data?: { assets?: { nodes: readonly TNode[] } | null } | null
}): NonNullable<TNode> {
  expect(result.errors).toBeUndefined()
  const node = result.data?.assets?.nodes[0]
  expect(node).toBeDefined()
  return node!
}

export function runAnonymousGraphQLQuery<TData, TVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
) {
  return runGraphQLQuery({ query, variables })
}

/**
 * Headers carrying an OAuth client_credentials bearer for the service identity
 * (scopes default to OAUTH_SCOPES → content:read_published + publish:read).
 * This is how the public renderer reads published content after the anon
 * lockdown.
 */
export async function serviceBearerHeaders(): Promise<Record<string, string>> {
  const client = await createTestOAuthClient()
  const token = await fetchClientCredentialsToken(getTestApp(), client)
  return bearerHeaders(token.access_token)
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
            set_config('jwt.claims.role', $5::text, true),
            set_config('jwt.claims.permissions', $6::text, true)`,
    [
      DB_ROLE_USER,
      userId,
      email,
      name,
      role,
      permissionsForRole(role).join(' '),
    ],
  )
}

/**
 * Drops the active session role/claims and elevates to the schema owner.
 * Used by tests that need to bypass RLS (e.g. reading audit_log, simulating
 * worker-driven mutations) or fabricate state out-of-band.
 */
export async function becomeOwner(client: PoolClient) {
  await client.query('RESET ALL')
  await client.query('SET ROLE TO rblocks_backend_owner')
}

export async function becomeAnonymous(client: PoolClient) {
  await client.query(`SELECT set_config('role', $1::text, true)`, [
    DB_ROLE_ANON,
  ])
}

export interface TestClient extends AsyncDisposable {
  client: PoolClient
}

export async function openTestClient(): Promise<TestClient> {
  const client = await getDbPool().connect()
  return {
    client,
    async [Symbol.asyncDispose]() {
      try {
        await client.query('reset all')
      } finally {
        client.release()
      }
    },
  }
}

export async function openOwnerClient(): Promise<TestClient> {
  const handle = await openTestClient()
  try {
    await becomeOwner(handle.client)
  } catch (e) {
    await handle[Symbol.asyncDispose]()
    throw e
  }
  return handle
}

async function openTestTxn(): Promise<TestClient> {
  const client = await getDbPool().connect()
  await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE;')
  return {
    client,
    async [Symbol.asyncDispose]() {
      try {
        await client.query('ROLLBACK;')
        await client.query('RESET ALL;')
      } finally {
        client.release()
      }
    },
  }
}

/** Runs `fn` as the database owner, then returns to the default test user. */
export async function withOwner<T>(client: PoolClient, fn: () => Promise<T>) {
  await becomeOwner(client)
  try {
    return await fn()
  } finally {
    await becomeUser(client)
  }
}

export async function withRootDb<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  await using handle = await openTestTxn()
  return await fn(handle.client)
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
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu
const EMBEDDED_UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu
const LTREE_ID_SEGMENT_RE =
  /[0-9a-f]{8}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{12}/gu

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
