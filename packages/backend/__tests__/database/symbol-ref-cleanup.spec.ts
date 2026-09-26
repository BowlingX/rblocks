import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { findEmbeddingVariantIds } from '#worker/tasks/cleanup-symbol-references.js'

import { becomeUser, withRootDb } from '../helpers/pg-session.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

async function createSymbol(
  client: PoolClient,
  slug: string,
  name = 'Symbol',
): Promise<{ nodeId: string; symbolId: string }> {
  const symbolId = (await client.query<{ id: string }>(`select uuidv7() as id`))
    .rows[0]!.id
  const {
    rows: [node],
  } = await client.query<{ id: string }>(
    `select id from app_public.create_symbol_with_document(
       $1::uuid, $2::bytea, $3::text, $4::text, null
     )`,
    [symbolId, Buffer.from('symbol-data'), name, slug],
  )
  return { nodeId: node!.id, symbolId }
}

function baselineVariantId(client: PoolClient, documentId: string) {
  return client
    .query<{ id: string }>(`select app_private.baseline_variant_id($1) as id`, [
      documentId,
    ])
    .then((r) => r.rows[0]!.id)
}

describe('symbol reference cleanup', () => {
  test('deleting a symbol orphans its document and enqueues cleanupSymbolReferences', () =>
    withRootDb(async (client) => {
      await becomeUser(client, 'sym-clean', 'symclean@test.com', 'User', 'user')
      await client.query(
        `select set_config('jwt.claims.client_id', 'connector-x', true)`,
      )
      const { nodeId, symbolId } = await createSymbol(client, 'cleanup-me')

      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])

      const {
        rows: [doc],
      } = await client.query<{ deleted_at: Date | null }>(
        `select deleted_at from app_public.document where id = $1`,
        [symbolId],
      )
      expect(doc?.deleted_at).not.toBeNull()

      await client.query('RESET role')
      const { rows: jobs } = await client.query<{
        payload: { symbolId: string; actor: { clientId: string | null } }
      }>(
        `select jobs.payload from graphile_worker._private_jobs as jobs
         join graphile_worker._private_tasks as tasks on tasks.id = jobs.task_id
         where tasks.identifier = 'cleanupSymbolReferences'
           and jobs.key = 'cleanup-symbol-refs:' || $1`,
        [symbolId],
      )
      expect(jobs).toHaveLength(1)
      expect(jobs[0]?.payload.symbolId).toBe(symbolId)
      expect(jobs[0]?.payload.actor.clientId).toBe('connector-x')
    }))

  test('reverse lookup finds live embedders, symbols first, and excludes trashed ones', () =>
    withRootDb(async (client) => {
      await becomeUser(client, 'sym-rev', 'symrev@test.com', 'User', 'user')
      const { symbolId } = await createSymbol(client, 'shared-symbol')

      const pageId = await createDocumentWithContent(client)
      await primeDefaultVariantCache(client, pageId, { symbolRefs: [symbolId] })

      const embedder = await createSymbol(client, 'embedding-symbol')
      await primeDefaultVariantCache(client, embedder.symbolId, {
        symbolRefs: [symbolId],
      })

      const sibling = await createSymbol(client, 'sibling-symbol')
      await primeDefaultVariantCache(client, sibling.symbolId, {
        symbolRefs: [symbolId],
      })

      await client.query(`select app_public.delete_symbol_node($1)`, [
        sibling.nodeId,
      ])

      const ids = await findEmbeddingVariantIds(
        { query: (text, values) => client.query(text, values) },
        symbolId,
      )

      expect(ids).toEqual([
        await baselineVariantId(client, embedder.symbolId),
        await baselineVariantId(client, pageId),
      ])
    }))

  test('deleted symbols are detectable via deleted_at (restore-time sanitization)', () =>
    withRootDb(async (client) => {
      await becomeUser(client, 'sym-del', 'symdel@test.com', 'User', 'user')
      const deleted = await createSymbol(client, 'gone-symbol')
      const live = await createSymbol(client, 'live-symbol')

      await client.query(`select app_public.delete_symbol_node($1)`, [
        deleted.nodeId,
      ])

      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.document
         where id = any($1::uuid[]) and deleted_at is not null`,
        [[deleted.symbolId, live.symbolId]],
      )
      expect(rows.map((r) => r.id)).toEqual([deleted.symbolId])
    }))
})
