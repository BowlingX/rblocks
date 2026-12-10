import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, test } from 'vitest'

import { purgeDeletedContent } from '#worker/tasks/purge-deleted-content.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { committed } from '../helpers/races.js'
import {
  deleteContentNode,
  existingDocuments,
  makeTemplate,
} from '../helpers/restore.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

const nodeIds: string[] = []
const documentIds: string[] = []

afterAll(async () => {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `delete from app_public.document where id = any($1::uuid[])`,
    [documentIds],
  )
  await owner.client.query(
    `delete from app_public.audit_log where entity_id = any($1::uuid[])`,
    [nodeIds],
  )
  await owner.client.query(
    `delete from app_private.purged_tree_node where node_id = any($1::uuid[])`,
    [nodeIds],
  )
})

async function trashTemplate(daysAgo: number, recordedDaysAgo = daysAgo) {
  const template = await committed(async (client) => {
    const made = await makeTemplate(client, `retention-${randomUUID()}`)
    await deleteContentNode(client, 'template', made.nodeId)
    return made
  })
  nodeIds.push(template.nodeId)
  documentIds.push(template.documentId)
  await using owner = await openOwnerClient()
  await owner.client.query(
    `update app_public.audit_log set created_at = now() - make_interval(days => $2)
     where entity_id = $1 and action = 'TEMPLATE_DELETED'`,
    [template.nodeId, recordedDaysAgo],
  )
  await owner.client.query(
    `update app_public.document set deleted_at = now() - make_interval(days => $2)
     where id = $1`,
    [template.documentId, daysAgo],
  )
  return template
}

describe('purgeDeletedContent task', () => {
  test('deletes documents whose last deletion is past the retention window, without an audit entry', async () => {
    const old = await trashTemplate(31)
    const recent = await trashTemplate(1)
    const deletedAgain = await trashTemplate(1, 31)

    await purgeDeletedContent({}, buildPoolHelpers(getDbPool()))

    await using owner = await openOwnerClient()
    const kept = await existingDocuments(owner.client, [
      old.documentId,
      recent.documentId,
      deletedAgain.documentId,
    ])
    expect(kept.toSorted()).toEqual(
      [recent.documentId, deletedAgain.documentId].toSorted(),
    )
    const { rows } = await owner.client.query(
      `select 1 from app_public.audit_log
       where entity_id = $1 and action = 'TEMPLATE_PURGED'`,
      [old.nodeId],
    )
    expect(rows).toEqual([])
  })
})
