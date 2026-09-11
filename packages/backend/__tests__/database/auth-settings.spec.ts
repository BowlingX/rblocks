import { describe, expect, test } from 'vitest'

import {
  ADMIN_ID,
  becomeAdmin,
  expectPgError,
  readAdminAudit,
  seedProvider,
  seedUser,
} from '../helpers/admin.js'
import {
  becomeAnonymous,
  becomeOwner,
  becomeUser,
  withRootDb,
} from '../helpers/utils.js'

async function readSettings(client: import('pg').PoolClient) {
  const { rows } = await client.query<{
    password_sign_in_enabled: boolean
    password_sign_in_blockers: string[]
  }>(
    `select password_sign_in_enabled, password_sign_in_blockers::text[] as password_sign_in_blockers from app_public.current_auth_settings()`,
  )
  return rows[0]!
}

describe('login_options', () => {
  test('is readable without a session', () =>
    withRootDb(async (client) => {
      await becomeAnonymous(client)
      const { rows } = await client.query<{
        password_sign_in_enabled: boolean
      }>(`select password_sign_in_enabled from app_public.login_options()`)
      expect(rows[0]?.password_sign_in_enabled).toBe(true)
    }))
})

describe('auth settings', () => {
  test('current_auth_settings requires user_manage', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      await expectPgError(
        client,
        `select * from app_public.current_auth_settings()`,
        [],
        '42501',
      )
    }))

  test('password sign-in stays on until an admin can use a provider', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      expect((await readSettings(client)).password_sign_in_blockers).toEqual([
        'no_enabled_provider',
        'no_admin_with_external_account',
      ])
      await expectPgError(
        client,
        `select app_public.update_auth_settings(false)`,
        [],
        'BL005',
      )

      await seedProvider(client, 'okta')
      await becomeAdmin(client)
      expect((await readSettings(client)).password_sign_in_blockers).toEqual([
        'no_admin_with_external_account',
      ])

      await seedUser(client, 'sso-admin', {
        role: 'admin',
        providers: ['okta'],
      })
      await becomeAdmin(client)
      expect((await readSettings(client)).password_sign_in_blockers).toEqual([])

      const { rows } = await client.query<{
        password_sign_in_enabled: boolean
      }>(
        `select (app_public.update_auth_settings(false)).password_sign_in_enabled`,
      )
      expect(rows[0]?.password_sign_in_enabled).toBe(false)

      const anonymous = await client.query<{
        password_sign_in_enabled: boolean
      }>(`select password_sign_in_enabled from app_public.login_options()`)
      expect(anonymous.rows[0]?.password_sign_in_enabled).toBe(false)
    }))

  test('with password sign-in off, removing the last admin provider path is refused', () =>
    withRootDb(async (client) => {
      await seedProvider(client, 'okta')
      await seedUser(client, 'sso-admin', {
        role: 'admin',
        providers: ['okta'],
      })
      await becomeAdmin(client)
      await client.query(`select app_public.update_auth_settings(false)`)

      await expectPgError(
        client,
        `select app_public.set_identity_provider_enabled('okta', false)`,
        [],
        'BL005',
      )
      await expectPgError(
        client,
        `select app_public.delete_identity_provider('okta')`,
        [],
        'BL005',
      )
      await expectPgError(
        client,
        `select app_public.set_user_role('sso-admin', 'user')`,
        [],
        'BL005',
      )
      await expectPgError(
        client,
        `select app_public.ban_user('sso-admin')`,
        [],
        'BL005',
      )
      await becomeOwner(client)
      await expectPgError(
        client,
        `delete from app_auth."account" where "userId" = 'sso-admin'`,
        [],
        'BL005',
      )
      await becomeAdmin(client)

      await client.query(`select app_public.update_auth_settings(true)`)
      await client.query(
        `select app_public.set_identity_provider_enabled('okta', false)`,
      )

      const audit = await readAdminAudit<{ action: string; detail: unknown }>(
        client,
        () => becomeAdmin(client),
      )
      expect(audit.map((row) => row.action)).toEqual([
        'AUTH_SETTINGS_UPDATED',
        'AUTH_SETTINGS_UPDATED',
        'IDENTITY_PROVIDER_UPDATED',
      ])
      expect(audit[0]).toMatchObject({
        detail: { passwordSignInEnabled: false },
        user_id: ADMIN_ID,
      })
    }))
})
