import type { PoolClient } from 'pg'

import { afterAll, describe, expect, test } from 'vitest'

import { pruneAuditLog } from '#worker/tasks/prune-audit-log.js'

import {
  becomeOwner,
  becomeUser,
  openTestClient,
} from '../helpers/pg-session.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

const auditIds: string[] = []
const purgedNodeIds: string[] = []

afterAll(async () => {
  await using handle = await openTestClient()
  await becomeOwner(handle.client)
  await handle.client.query(
    `delete from app_public.audit_log where id = any($1::uuid[])`,
    [auditIds],
  )
  await handle.client.query(
    `delete from app_private.purged_tree_node where node_id = any($1::uuid[])`,
    [purgedNodeIds],
  )
})

async function newId(client: PoolClient) {
  const { rows } = await client.query<{ id: string }>(`select uuidv7() as id`)
  return rows[0]!.id
}

async function seedPurgedNode(client: PoolClient, daysAgo: number) {
  const nodeId = await newId(client)
  purgedNodeIds.push(nodeId)
  await client.query(
    `insert into app_private.purged_tree_node (tree, node_id, purged_at)
     values ('template', $1, now() - make_interval(days => $2))`,
    [nodeId, daysAgo],
  )
  return nodeId
}

async function seedAssetDeletion(client: PoolClient, assetId: string | null) {
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.audit_log (action, entity_type, entity_id, created_at)
     values ('ASSET_DELETED', 'asset', uuidv7(), now() - make_interval(days => 400))
     returning id`,
  )
  const id = rows[0]!.id
  auditIds.push(id)
  await client.query(
    `insert into app_public.audit_asset_detail (audit_id, slug, node_type, asset_id)
     values ($1, 'x', $2, $3)`,
    [id, assetId ? 'asset' : 'folder', assetId],
  )
  return id
}

async function seedTemplateDeletion(
  client: PoolClient,
  entityId: string,
  daysAgo: number,
  documentId: string | null = null,
) {
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.audit_log (action, entity_type, entity_id, created_at)
     values ('TEMPLATE_DELETED', 'template', $1, now() - make_interval(days => $2))
     returning id`,
    [entityId, daysAgo],
  )
  const id = rows[0]!.id
  auditIds.push(id)
  await client.query(
    `insert into app_public.audit_template_detail (audit_id, slug, node_type, document_id)
     values ($1, 'x', $2, $3)`,
    [id, documentId ? 'template' : 'folder', documentId],
  )
  return id
}

async function seedAdminRow(client: PoolClient, daysAgo: number) {
  const { rows } = await client.query<{ id: string }>(
    `select app_private.audit_admin('AUTH_SETTINGS_UPDATED') as id`,
  )
  const id = rows[0]!.id
  auditIds.push(id)
  await client.query(
    `update app_public.audit_log set created_at = now() - make_interval(days => $2) where id = $1`,
    [id, daysAgo],
  )
  return id
}

async function remaining(client: PoolClient) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.audit_log where id = any($1::uuid[])`,
    [auditIds],
  )
  return new Set(rows.map((row) => row.id))
}

describe('pruneAuditLog', () => {
  test('drops old rows but keeps deletion rows the trash still restores from', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await becomeOwner(client)

    const recent = await seedAdminRow(client, 1)
    const stale = await seedAdminRow(client, 400)
    await client.query('begin')
    await becomeUser(client)
    const { rows: nodes } = await client.query<{ id: string }>(
      `select id from app_public.add_template_node(null, 'kept', 'folder')`,
    )
    await client.query('commit')
    const restoredNode = nodes[0]!.id
    await becomeOwner(client)
    const { rows: created } = await client.query<{ id: string }>(
      `select id from app_public.audit_log where entity_id = $1`,
      [restoredNode],
    )
    auditIds.push(...created.map((row) => row.id))
    const restoredDeletion = await seedTemplateDeletion(
      client,
      restoredNode,
      400,
    )
    const restorableDeletion = await seedTemplateDeletion(
      client,
      await newId(client),
      400,
    )

    await pruneAuditLog({}, buildPoolHelpers(pool))

    const left = await remaining(client)
    expect(left.has(recent)).toBe(true)
    expect(left.has(restorableDeletion)).toBe(true)
    expect(left.has(stale)).toBe(false)
    expect(left.has(restoredDeletion)).toBe(false)

    await client.query(`delete from app_public.template_tree where id = $1`, [
      restoredNode,
    ])
    await client.query(
      `delete from app_auth."user" where id = 'prune-audit-user'`,
    )
  })

  test('drops the deletion rows of purged trash entries and forgets old purges', async () => {
    await using handle = await openTestClient()
    const { client } = handle
    await becomeOwner(client)

    const oldPurge = await seedPurgedNode(client, 400)
    const recentPurge = await seedPurgedNode(client, 1)
    const purgedDeletion = await seedTemplateDeletion(client, recentPurge, 400)
    const folderDeletion = await seedAssetDeletion(client, null)
    const goneAssetDeletion = await seedAssetDeletion(
      client,
      await newId(client),
    )
    const goneTemplateDeletion = await seedTemplateDeletion(
      client,
      await newId(client),
      400,
      await newId(client),
    )

    await pruneAuditLog({}, buildPoolHelpers(getDbPool()))

    const left = await remaining(client)
    expect(left.has(folderDeletion)).toBe(true)
    expect(left.has(purgedDeletion)).toBe(false)
    expect(left.has(goneAssetDeletion)).toBe(false)
    expect(left.has(goneTemplateDeletion)).toBe(false)
    const { rows } = await client.query<{ node_id: string }>(
      `select node_id from app_private.purged_tree_node where node_id = any($1::uuid[])`,
      [[oldPurge, recentPurge]],
    )
    expect(rows.map((row) => row.node_id)).toEqual([recentPurge])
  })
})
