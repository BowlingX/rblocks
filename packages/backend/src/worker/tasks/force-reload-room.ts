import type { Task } from 'graphile-worker'

import { replacePageDocContent } from '@rblocks/core/cms/document.js'
import * as Y from 'yjs'

import type { Collaboration } from '#hocuspocus/instance.js'

import {
  type CollabActor,
  collabContextFromActor,
} from '#hocuspocus/context.js'

async function applyRestoredContent(
  hocuspocus: Collaboration,
  variantId: string,
  data: Buffer,
  actor: CollabActor,
) {
  const restored = new Y.Doc()
  Y.applyUpdate(restored, new Uint8Array(data))
  try {
    const connection = await hocuspocus.openDirectConnection(
      variantId,
      collabContextFromActor(actor),
    )
    try {
      await connection.transact((doc) => replacePageDocContent(doc, restored))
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

    const pending = await helpers.query(
      `select 1 from app_private.pending_content_restore
       where variant_id = $1 and history_id = $2`,
      [variantId, historyId],
    )
    if (pending.rowCount === 0) return

    const { rows } = await helpers.query<{ data: Buffer | null }>(
      'select data from app_public.document_publish_history where id = $1',
      [historyId],
    )
    const [row] = rows
    if (!row) throw new Error(`Publish history ${historyId} is gone`)
    const data = row.data
    if (data) {
      await applyRestoredContent(hocuspocus, variantId, data, actor)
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
