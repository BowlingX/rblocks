import type { Pool, PoolClient } from 'pg'

import { SkipFurtherHooksError } from '@hocuspocus/common'
import { Database } from '@hocuspocus/extension-database'
import { logger } from '@rblocks/core/logger'

import { config } from '#config.js'
import { contentHash } from '#lib/content-hash.js'
import { DEFAULT_ROLE } from '#lib/permissions.js'
import { serializeFromBinary } from '#lib/serialize.js'

import type { CollabContext } from './context.js'

interface UserTxn extends AsyncDisposable {
  client: PoolClient
  commit(): Promise<void>
}

async function openUserTxn(
  pool: Pool,
  context: CollabContext,
): Promise<UserTxn> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(
      `SELECT set_config('role', $1::text, true),
              set_config('jwt.claims.user_id', $2::text, true),
              set_config('jwt.claims.email', $3::text, true),
              set_config('jwt.claims.name', $4::text, true),
              set_config('jwt.claims.role', $5::text, true),
              set_config('jwt.claims.permissions', $6::text, true),
              set_config('jwt.claims.client_id', $7::text, true)`,
      [
        config.DB_ROLE_USER,
        context.userId,
        context.email,
        context.name,
        context.role || DEFAULT_ROLE,
        context.permissions.join(' '),
        context.clientId ?? '',
      ],
    )
  } catch (e) {
    client.release()
    throw e
  }

  let committed = false
  return {
    client,
    async commit() {
      await client.query('commit')
      committed = true
    },
    async [Symbol.asyncDispose]() {
      try {
        if (!committed) await client.query('rollback')
      } finally {
        client.release()
      }
    },
  }
}

async function withUser<T>(
  pool: Pool,
  context: CollabContext,
  callback: (client: PoolClient) => Promise<T>,
) {
  await using txn = await openUserTxn(pool, context)
  const result = await callback(txn.client)
  await txn.commit()
  return result
}

async function fetchDocumentState(
  pool: Pool,
  variantId: string,
  context: CollabContext,
): Promise<Buffer> {
  const result = await withUser(pool, context, async (client) => {
    return await client.query(
      `select data from app_public.document_variant where id = $1`,
      [variantId],
    )
  })
  const data = result.rows[0]?.data as Buffer | undefined
  if (!data) {
    throw new Error(
      `fetchDocumentState: variant ${variantId} not found or not readable`,
    )
  }
  return data
}

interface SerializedSnapshot {
  staticDoc: ReturnType<typeof serializeFromBinary>['staticDoc']
  refs: ReturnType<typeof serializeFromBinary>['refs']
  metadata: ReturnType<typeof serializeFromBinary>['metadata']
  hash: string
}

function trySerialize(
  state: Buffer,
  variantId: string,
): SerializedSnapshot | null {
  try {
    const { staticDoc, refs, metadata } = serializeFromBinary(state)
    return {
      staticDoc,
      refs,
      metadata,
      hash: contentHash({ content: staticDoc, metadata }),
    }
  } catch (err) {
    logger.warn(
      { err, variantId, component: 'collaboration' },
      'Serialization failed; persisting binary only',
    )
    return null
  }
}

interface UpdatedVariant {
  content_changed: boolean
}

function updateVariant(
  client: PoolClient,
  variantId: string,
  state: Buffer,
  snapshot: SerializedSnapshot | null,
) {
  if (!snapshot) {
    return client.query<UpdatedVariant>(
      `update app_public.document_variant
       set data = $2,
           updated_at = now()
       where id = $1
       returning false as content_changed`,
      [variantId, state],
    )
  }
  return client.query<UpdatedVariant>(
    `update app_public.document_variant as v
     set data = $2,
         current_content = case
           when content_hash is distinct from $5
           then $3::jsonb else current_content end,
         current_metadata = case
           when content_hash is distinct from $5
           then $4::jsonb else current_metadata end,
         content_hash = case
           when content_hash is distinct from $5
           then $5 else content_hash end,
         updated_at = now()
     from (
       select content_hash as previous_hash
       from app_public.document_variant
       where id = $1
     ) as before
     where v.id = $1
     returning before.previous_hash is distinct from $5 as content_changed`,
    [
      variantId,
      state,
      JSON.stringify(snapshot.staticDoc),
      JSON.stringify(snapshot.metadata),
      snapshot.hash,
    ],
  )
}

async function syncVariantRefs(
  client: PoolClient,
  variantId: string,
  refs: SerializedSnapshot['refs'],
) {
  await client.query('savepoint refs')
  try {
    await client.query(
      `select app_private.sync_variant_refs($1, $2::app_public.reference_kind[], $3::uuid[])`,
      [variantId, refs.kinds, refs.ids],
    )
    await client.query('release savepoint refs')
  } catch (err) {
    await client.query('rollback to savepoint refs')
    await client.query(`select app_private.mark_variant_refs_stale($1)`, [
      variantId,
    ])
    logger.warn(
      { err, variantId, component: 'collaboration' },
      'Reference synchronization failed; retrying on the next content change or publish',
    )
  }
}

class VariantGoneError extends Error {}

async function storeFailure(client: PoolClient, variantId: string) {
  const { rowCount } = await client.query(
    `select 1 from app_public.document_variant where id = $1`,
    [variantId],
  )
  return rowCount === 0
    ? new VariantGoneError(`storeDocumentState: variant ${variantId} not found`)
    : new Error(`storeDocumentState: variant ${variantId} not writable`)
}

export interface VariantState {
  variantId: string
  state: Buffer
}

async function storeVariant(
  client: PoolClient,
  { variantId, state }: VariantState,
  snapshot: SerializedSnapshot | null,
) {
  const updated = await updateVariant(client, variantId, state, snapshot)
  if (updated.rowCount === 0) throw await storeFailure(client, variantId)
  if (snapshot && updated.rows[0]?.content_changed) {
    await syncVariantRefs(client, variantId, snapshot.refs)
  }
}

/** Stores several variants in one transaction; a missing variant rolls back all of them. */
export async function storeDocumentStates(
  pool: Pool,
  states: readonly VariantState[],
  context: CollabContext,
): Promise<void> {
  const serialized = states.map((variant) => ({
    variant,
    snapshot: trySerialize(variant.state, variant.variantId),
  }))

  await withUser(pool, context, async (client) => {
    for (const { variant, snapshot } of serialized) {
      // oxlint-disable-next-line no-await-in-loop
      await storeVariant(client, variant, snapshot)
    }
  })
}

export function storeDocumentState(
  pool: Pool,
  variantId: string,
  state: Buffer,
  context: CollabContext,
) {
  return storeDocumentStates(pool, [{ variantId, state }], context)
}

export function createDatabaseExtension(pool: Pool) {
  return new Database({
    fetch: ({ documentName, context }) =>
      fetchDocumentState(pool, documentName, context),
    store: async ({ documentName, state, lastContext, instance }) => {
      try {
        await storeDocumentState(
          pool,
          documentName,
          Buffer.from(state),
          lastContext,
        )
      } catch (error) {
        if (!(error instanceof VariantGoneError)) throw error
        instance.closeConnections(documentName)
        throw new SkipFurtherHooksError(error.message)
      }
    },
  })
}
