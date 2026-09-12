import type { PoolClient } from 'pg'

import { expect, test } from 'vitest'

import { cliPgSettings } from '#pg/pg-settings.js'

import { asOwner, readAdminAudit, seedUser } from '../helpers/admin.js'
import { withRootDb } from '../helpers/utils.js'

type AuditRow = {
  action: string
  user_id: string | null
  target_user_id: string | null
}

async function becomeCli(client: PoolClient) {
  await client.query('RESET ALL')
  const settings = Object.entries(cliPgSettings())
  await client.query(
    `select set_config(s.key, s.value, true)
     from unnest($1::text[], $2::text[]) as s(key, value)`,
    [settings.map(([key]) => key), settings.map(([, value]) => value)],
  )
}

test('an actor without a user account passes the permission gate', () =>
  withRootDb(async (client) => {
    await seedUser(client, 'reader')
    await becomeCli(client)

    const { rows } = await client.query<{ email: string }>(
      `select email from app_public.managed_user where id = 'reader'`,
    )
    expect(rows[0]?.email).toBe('reader@test.com')
  }))

test('its changes are audited as system actions', () =>
  withRootDb(async (client) => {
    await seedUser(client, 'target')
    await seedUser(client, 'keeper', { role: 'admin' })
    await becomeCli(client)

    const { rows } = await client.query<{ role: string }>(
      `select (app_public.set_user_role('target', 'publisher')).role`,
    )
    expect(rows[0]?.role).toBe('publisher')

    const audit = await readAdminAudit<AuditRow>(client, () =>
      becomeCli(client),
    )
    expect(audit).toEqual([
      expect.objectContaining({
        action: 'USER_ROLE_CHANGED',
        target_user_id: 'target',
        user_id: null,
      }),
    ])
  }))

test('it can change the login settings that record who changed them', () =>
  withRootDb(async (client) => {
    await becomeCli(client)

    await client.query(
      `select app_public.update_auth_settings(true, false, true)`,
    )
    const updatedBy = await asOwner(
      client,
      async () => {
        const { rows } = await client.query<{ updated_by: string | null }>(
          `select updated_by from app_private.auth_settings`,
        )
        return rows[0]?.updated_by
      },
      () => becomeCli(client),
    )
    expect(updatedBy).toBeNull()
  }))

test('a provider it registers has no admin to attribute it to', () =>
  withRootDb(async (client) => {
    await becomeCli(client)

    const { rows } = await client.query<{ created_by: string | null }>(
      `select (app_private.upsert_identity_provider(
         'idp-1', 'okta-cli', 'Okta', 'https://idp.example.com',
         '{"issuer":"https://idp.example.com","clientId":"c"}'::jsonb,
         '{}'::text[], null, true)).created_by`,
    )
    expect(rows[0]?.created_by).toBeNull()
  }))
