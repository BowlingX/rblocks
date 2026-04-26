import type { PoolClient } from 'pg'

import { Database } from '@hocuspocus/extension-database'

import { config } from '#config.js'

import type { CollabContext } from './context.js'

import { pool } from '../pg/pool.js'

async function withUser<T>(
  context: CollabContext,
  callback: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect()
  const { id, email, name, role } = context.session.user
  await client.query('begin')
  try {
    await client.query(
      `SELECT set_config('role', $1::text, true),
            set_config('jwt.claims.user_id', $2::text, true),
            set_config('jwt.claims.email', $3::text, true),
            set_config('jwt.claims.name', $4::text, true),
            set_config('jwt.claims.role', $5::text, true)`,
      [config.DB_ROLE_USER, id, email, name, role],
    )
    const result = await callback(client)
    await client.query('commit')
    return result
  } catch (e) {
    await client.query('rollback')
    throw e
  } finally {
    client.release()
  }
}

async function fetchDocumentState(
  id: string,
  context: CollabContext,
): Promise<Buffer | null> {
  const result = await withUser(context, async (client) => {
    return await client.query(
      'select data from app_public.document WHERE id = $1',
      [id],
    )
  })
  return result.rows[0]?.data ?? null
}

async function storeDocumentState(
  id: string,
  state: Buffer,
  context: CollabContext,
): Promise<void> {
  await withUser(context, async (client) => {
    return await client.query(
      `insert into app_public.document (id, data, created_at)
     values ($1, $2, now())
     on conflict (id)
     do update set data = $2, updated_at = now()`,
      [id, state],
    )
  })
}

export const databaseExtension = new Database({
  fetch: ({ documentName, context }) =>
    fetchDocumentState(documentName, context),
  store: async ({ documentName, state, lastContext }) => {
    await storeDocumentState(documentName, state, lastContext)
  },
})
