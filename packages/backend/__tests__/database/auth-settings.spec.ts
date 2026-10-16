import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { secondFactorState } from '#lib/auth-settings.js'

import {
  ADMIN_ID,
  becomeAdmin,
  expectPgError,
  readAdminAudit,
  seedPasskey,
  seedProvider,
  seedUser,
} from '../helpers/admin.js'
import {
  becomeAnonymous,
  becomeOwner,
  becomeUser,
  withRootDb,
} from '../helpers/pg-session.js'

async function readSettings(client: PoolClient) {
  const { rows } = await client.query<{
    password_sign_in_enabled: boolean
    password_sign_in_blockers: string[]
    second_factor_required: boolean
    can_require_second_factor: boolean
    passkey_sign_in_enabled: boolean
  }>(
    `select password_sign_in_enabled, password_sign_in_blockers::text[] as password_sign_in_blockers,
            second_factor_required, can_require_second_factor, passkey_sign_in_enabled
     from app_public.current_auth_settings()`,
  )
  return rows[0]!
}

async function enableTotp(client: PoolClient, userId: string) {
  await becomeOwner(client)
  await client.query(
    `update app_auth."user" set "twoFactorEnabled" = true where id = $1`,
    [userId],
  )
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
        `select app_public.update_auth_settings(false, false, true)`,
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
        `select (app_public.update_auth_settings(false, false, true)).password_sign_in_enabled`,
      )
      expect(rows[0]?.password_sign_in_enabled).toBe(false)

      const anonymous = await client.query<{
        password_sign_in_enabled: boolean
      }>(`select password_sign_in_enabled from app_public.login_options()`)
      expect(anonymous.rows[0]?.password_sign_in_enabled).toBe(false)
    }))

  test('an admin outside the provider allowed domains does not count, and narrowing them is refused', () =>
    withRootDb(async (client) => {
      await seedProvider(client, 'okta', { allowedDomains: ['corp.example'] })
      await seedUser(client, 'sso-admin', {
        role: 'admin',
        providers: ['okta'],
      })
      await becomeAdmin(client)
      expect((await readSettings(client)).password_sign_in_blockers).toEqual([
        'no_admin_with_external_account',
      ])

      await becomeOwner(client)
      await client.query(
        `update app_auth."ssoProvider" set "allowedDomains" = '["TEST.com"]'::jsonb`,
      )
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(false, false, true)`,
      )
      await becomeOwner(client)
      await expectPgError(
        client,
        `update app_auth."ssoProvider" set "allowedDomains" = '["corp.example"]'::jsonb`,
        [],
        'BL005',
      )
    }))

  test('leaves the settings it is not given unchanged', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(p_passkey_sign_in_enabled => false)`,
      )
      expect(await readSettings(client)).toMatchObject({
        password_sign_in_enabled: true,
        second_factor_required: false,
        passkey_sign_in_enabled: false,
      })
    }))

  test('with password sign-in off, removing the last admin provider path is refused', () =>
    withRootDb(async (client) => {
      await seedProvider(client, 'okta')
      await seedUser(client, 'sso-admin', {
        role: 'admin',
        providers: ['okta'],
      })
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(false, false, true)`,
      )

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

      await client.query(
        `select app_public.update_auth_settings(true, false, true)`,
      )
      await client.query(
        `select app_public.set_identity_provider_enabled('okta', false)`,
      )

      const audit = await readAdminAudit<{ action: string; detail: unknown }>(
        client,
        () => becomeAdmin(client),
      )
      expect(audit.map((row) => row.action)).toEqual([
        'IDENTITY_PROVIDER_CREATED',
        'AUTH_SETTINGS_UPDATED',
        'AUTH_SETTINGS_UPDATED',
        'IDENTITY_PROVIDER_UPDATED',
      ])
      expect(audit[1]).toMatchObject({
        detail: { passwordSignInEnabled: false },
        user_id: ADMIN_ID,
      })
    }))
})

describe('second factor enforcement', () => {
  test('requires the acting admin to have a factor first and to keep it', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      const before = await readSettings(client)
      expect(before.second_factor_required).toBe(false)
      expect(before.passkey_sign_in_enabled).toBe(true)

      await expectPgError(
        client,
        `select app_public.update_auth_settings(true, true, true)`,
        [],
        'BL006',
      )

      await seedPasskey(client, ADMIN_ID)
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(true, true, true)`,
      )
      expect((await readSettings(client)).second_factor_required).toBe(true)
      await expectPgError(
        client,
        `select app_public.update_auth_settings(p_passkey_sign_in_enabled => false)`,
        [],
        'BL006',
      )

      const audit = await readAdminAudit<{ action: string; detail: unknown }>(
        client,
        () => becomeAdmin(client),
      )
      expect(audit).toContainEqual(
        expect.objectContaining({
          action: 'AUTH_SETTINGS_UPDATED',
          detail: expect.objectContaining({ secondFactorRequired: true }),
        }),
      )
    }))

  test('gates password accounts without a factor, never provider-only accounts', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      await seedPasskey(client, ADMIN_ID)
      await seedProvider(client, 'okta')
      await seedUser(client, 'pw-user', { withPassword: true })
      await seedUser(client, 'sso-user', { providers: ['okta'] })
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(true, true, true)`,
      )

      await becomeOwner(client)
      expect((await secondFactorState(client, 'pw-user')).pending).toBe(true)
      expect((await secondFactorState(client, 'sso-user')).pending).toBe(false)
      expect((await secondFactorState(client, ADMIN_ID)).pending).toBe(false)

      await seedPasskey(client, 'pw-user')
      expect(await secondFactorState(client, 'pw-user')).toEqual({
        enforced: true,
        pending: false,
      })
      expect(await secondFactorState(client, 'sso-user')).toEqual({
        enforced: false,
        pending: false,
      })

      await becomeAdmin(client)
      await expectPgError(
        client,
        `select app_public.update_auth_settings(true, true, false)`,
        [],
        'BL006',
      )
      await enableTotp(client, ADMIN_ID)
      await becomeAdmin(client)
      await client.query(
        `select app_public.update_auth_settings(true, true, false)`,
      )
      await becomeOwner(client)
      expect((await secondFactorState(client, 'pw-user')).pending).toBe(true)

      const anonymous = await client.query<{
        passkey_sign_in_enabled: boolean
      }>(`select passkey_sign_in_enabled from app_public.login_options()`)
      expect(anonymous.rows[0]?.passkey_sign_in_enabled).toBe(false)
    }))
})
