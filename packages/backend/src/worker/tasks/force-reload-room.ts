import type { Task } from 'graphile-worker'

import { createPageDocument, restorePageContent } from '@rblocks/core/cms'
import * as Y from 'yjs'

import {
  type CollabActor,
  collabContextFromActor,
} from '#hocuspocus/context.js'
import { hocuspocus } from '#hocuspocus/instance.js'

type Helpers = Parameters<Task<'forceReloadRoom'>>[1]

async function findDeletedSymbolIds(
  helpers: Helpers,
  symbolIds: string[],
): Promise<string[]> {
  if (symbolIds.length === 0) return []
  const { rows } = await helpers.query<{ id: string }>(
    `select id from app_public.document
     where id = any($1::uuid[]) and deleted_at is not null`,
    [symbolIds],
  )
  return rows.map((r) => r.id)
}

async function applyRestoredContent(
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
    }).getReferencedSymbolIds()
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

export const forceReloadRoom: Task<'forceReloadRoom'> = async (
  payload,
  helpers,
) => {
  const { variantId, documentId, historyId, actor } = payload

  const { rows } = await helpers.query<{ data: Buffer | null }>(
    'select data from app_public.document_publish_history where id = $1',
    [historyId],
  )
  const data = rows[0]?.data
  if (data) await applyRestoredContent(variantId, data, actor, helpers)

  await helpers.query('select pg_notify($1, $2)', [
    `content_restored:doc:${documentId}`,
    JSON.stringify({ event: 'restored', id: variantId }),
  ])
}
