import type { Task } from 'graphile-worker'

import { createPageDocument } from '@rblocks/core/cms/document.js'

import type { Collaboration } from '#hocuspocus/instance.js'

import {
  type CollabActor,
  collabContextFromActor,
} from '#hocuspocus/context.js'

type Helpers = Parameters<Task<'cleanupSymbolReferences'>>[1]

async function symbolStillDeleted(helpers: Helpers, symbolId: string) {
  const { rows } = await helpers.query<{ deleted_at: Date | null }>(
    'select deleted_at from app_public.document where id = $1',
    [symbolId],
  )
  return Boolean(rows[0]?.deleted_at)
}

export async function findEmbeddingVariantIds(
  helpers: Pick<Helpers, 'query'>,
  symbolId: string,
) {
  const { rows } = await helpers.query<{ id: string }>(
    `select v.id
     from app_public.document_variant_ref r
     join app_public.document_variant v on v.id = r.variant_id
     join app_public.document d on d.id = v.document_id
     where r.document_id = $1 and r.kind = 'symbol' and r.in_draft
       and d.deleted_at is null
     order by exists (
       select 1 from app_public.symbol_tree s where s.document_id = d.id
     ) desc`,
    [symbolId],
  )
  return rows.map((r) => r.id)
}

async function stripSymbolFromVariant(
  hocuspocus: Collaboration,
  variantId: string,
  symbolId: string,
  actor: CollabActor,
) {
  const connection = await hocuspocus.openDirectConnection(
    variantId,
    collabContextFromActor(actor),
  )
  try {
    await connection.transact((doc) => {
      createPageDocument({ ydoc: doc, registry: {} }).removeSymbolRefs(symbolId)
    })
  } finally {
    await connection.disconnect()
  }
}

/**
 * Strips a deleted symbol's `$symbol-ref` nodes out of every draft that still
 * embeds it, so the change rides the normal publish workflow onto published
 * pages. Skips if the symbol was restored before the job ran, and never touches
 * variants whose own document is in Trash.
 */
export function createCleanupSymbolReferences(
  hocuspocus: Collaboration,
): Task<'cleanupSymbolReferences'> {
  return async (payload, helpers) => {
    const { symbolId, actor } = payload

    if (!(await symbolStillDeleted(helpers, symbolId))) return

    const failures: string[] = []
    for (const variantId of await findEmbeddingVariantIds(helpers, symbolId)) {
      try {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        await stripSymbolFromVariant(hocuspocus, variantId, symbolId, actor)
      } catch (err) {
        helpers.logger.error(
          `cleanupSymbolReferences: failed to strip symbol ${symbolId} from variant ${variantId}: ${String(err)}`,
        )
        failures.push(variantId)
      }
    }

    if (failures.length > 0) {
      throw new Error(
        `cleanupSymbolReferences: ${failures.length} variant(s) failed for symbol ${symbolId}`,
      )
    }
  }
}
