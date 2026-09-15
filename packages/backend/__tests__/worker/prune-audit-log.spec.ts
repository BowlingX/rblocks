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

afterAll(async () => {
  await using handle = await openTestClient()
  await becomeOwner(handle.client)
  await handle.client.query(
    `delete from app_public.audit_log where id = any($1::uuid[])`,
    [auditIds],
  )
})

async function seedTemplateDeletion(
  client: PoolClient,
  entityId: string,
  daysAgo: number,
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
    `insert into app_public.audit_template_detail (audit_id, slug, node_type) values ($1, 'x', 'folder')`,
    [id],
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
    const { rows: absent } = await client.query<{ id: string }>(
      `select uuidv7() as id`,
    )
    const restorableDeletion = await seedTemplateDeletion(
      client,
      absent[0]!.id,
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
})
