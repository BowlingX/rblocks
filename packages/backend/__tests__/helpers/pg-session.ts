import type { PoolClient } from 'pg'

import { config } from '#config.js'
import { permissionsForRole } from '#lib/permissions.js'

const DB_ROLE_ANON = config.DB_ROLE_ANON
const DB_ROLE_USER = config.DB_ROLE_USER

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

/** Makes the current session a delegated access token of `clientId`. */
export async function actThrough(client: PoolClient, clientId: string) {
  await client.query(`select set_config('jwt.claims.client_id', $1, true)`, [
    clientId,
  ])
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
        await client.query('reset role')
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

/** Runs `fn` with the owner's rights but the session's claims, for states no API function produces. */
export async function asOwner<T>(client: PoolClient, fn: () => Promise<T>) {
  const { rows } = await client.query<{ role: string }>(
    `select current_setting('role') as role`,
  )
  await client.query(`set local role rblocks_backend_owner`)
  const result = await fn()
  await client.query(`select set_config('role', $1, true)`, [rows[0]!.role])
  return result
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
