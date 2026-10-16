import type { Task } from 'graphile-worker'

import {
  createPageDocument,
  restorePageContent,
} from '@rblocks/core/cms/document.js'
import * as Y from 'yjs'

import type { Collaboration } from '#hocuspocus/instance.js'

import {
  type CollabActor,
  collabContextFromActor,
} from '#hocuspocus/context.js'

type Helpers = Parameters<Task<'forceReloadRoom'>>[1]

async function findDeletedSymbolIds(helpers: Helpers, symbolIds: string[]) {
  if (symbolIds.length === 0) return []
  const { rows } = await helpers.query<{ id: string }>(
    `select id from app_public.document
     where id = any($1::uuid[]) and deleted_at is not null`,
    [symbolIds],
  )
  return rows.map((r) => r.id)
}

async function applyRestoredContent(
  hocuspocus: Collaboration,
  variantId: string,
  data: Buffer,
  actor: CollabActor,
  helpers: Helpers,
) {
  const restored = new Y.Doc()
  Y.applyUpdate(restored, new Uint8Array(data))
  try {
    const referenced = createPageDocument({
      ydoc: restored,
      registry: {},
    }).references.ids('symbol')
    const deletedSymbolIds = await findDeletedSymbolIds(helpers, referenced)

    const connection = await hocuspocus.openDirectConnection(
      variantId,
      collabContextFromActor(actor),
    )
    try {
      await connection.transact((doc) =>
        restorePageContent(doc, restored, deletedSymbolIds),
      )
    } finally {
      await connection.disconnect()
    }
  } finally {
    restored.destroy()
  }
}

export function createForceReloadRoom(
  hocuspocus: Collaboration,
): Task<'forceReloadRoom'> {
  return async (payload, helpers) => {
    const { variantId, documentId, historyId, actor } = payload

    const { rows } = await helpers.query<{ data: Buffer | null }>(
      'select data from app_public.document_publish_history where id = $1',
      [historyId],
    )
    const [row] = rows
    if (!row) throw new Error(`Publish history ${historyId} is gone`)
    const data = row.data
    if (data) {
      await applyRestoredContent(hocuspocus, variantId, data, actor, helpers)
    }

    await helpers.query(
      `delete from app_private.pending_content_restore
       where variant_id = $1 and history_id = $2`,
      [variantId, historyId],
    )
    await helpers.query('select pg_notify($1, $2)', [
      `content_restored:doc:${documentId}`,
      JSON.stringify({ event: 'restored', id: variantId }),
    ])
  }
}
