import { describe, expect, test } from 'vitest'

import {
  ADMIN_ID,
  becomeAdmin,
  expectPgError,
  readAdminAudit,
  seedPasskey,
  seedProvider,
  seedSession,
  seedUser,
} from '../helpers/admin.js'
import { becomeUser, withRootDb } from '../helpers/pg-session.js'

async function seedFixture(client: import('pg').PoolClient) {
  await seedUser(client, 'invited', { inviteExpiresAt: '2999-01-01' })
  await seedUser(client, 'expired', { inviteExpiresAt: '2000-01-01' })
  await seedProvider(client, 'okta')
  await seedUser(client, 'active', { withPassword: true, providers: ['okta'] })
  await seedUser(client, 'blocked', { withPassword: true, banned: true })
  await seedUser(client, 'lapsed', {
    withPassword: true,
    banned: true,
    banExpires: '2000-01-01',
  })
  await seedUser(client, 'other-admin', { role: 'admin', withPassword: true })
}

function withAdminFixture<T>(
  body: (client: import('pg').PoolClient) => Promise<T>,
) {
  return withRootDb(async (client) => {
    await seedFixture(client)
    await becomeAdmin(client)
    return body(client)
  })
}

describe('managed_user', () => {
  test('is hidden without user_manage', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      await expectPgError(
        client,
        'select id from app_public.managed_user',
        [],
        '42501',
      )
    }))

  test('derives status, password and linked providers', () =>
    withAdminFixture(async (client) => {
      const { rows } = await client.query<{
        id: string
        status: string
        has_password: boolean
        linked_provider_ids: string[]
        banned: boolean
        invite_expires_at: string | null
      }>(
        `select id, status, has_password, linked_provider_ids, banned, invite_expires_at
         from app_public.managed_user where id <> $1 order by id`,
        [ADMIN_ID],
      )
      const byId = Object.fromEntries(rows.map((row) => [row.id, row]))

      expect(byId['invited']).toMatchObject({
        status: 'invited',
        has_password: false,
        linked_provider_ids: [],
      })
      expect(byId['invited']?.invite_expires_at).not.toBeNull()
      expect(byId['expired']?.status).toBe('invite_expired')
      expect(byId['active']).toMatchObject({
        status: 'active',
        has_password: true,
        linked_provider_ids: ['okta'],
      })
      expect(byId['blocked']).toMatchObject({ status: 'banned', banned: true })
      expect(byId['lapsed']).toMatchObject({ status: 'active', banned: false })
    }))

  test('a passkey ends the invitation', () =>
    withRootDb(async (client) => {
      await seedUser(client, 'passkey-only', { inviteExpiresAt: '2999-01-01' })
      await seedPasskey(client, 'passkey-only')
      await becomeAdmin(client)
      const { rows } = await client.query<{
        status: string
        invite_expires_at: string | null
      }>(
        `select status, invite_expires_at from app_public.managed_user where id = 'passkey-only'`,
      )
      expect(rows[0]).toEqual({ status: 'active', invite_expires_at: null })
    }))

  test('search narrows by text, role and status and sorts', () =>
    withAdminFixture(async (client) => {
      const byText = await client.query<{ id: string }>(
        `select id from app_public.search_managed_users('ACTIV')`,
      )
      expect(byText.rows.map((row) => row.id)).toEqual(['active'])

      const admins = await client.query<{ id: string }>(
        `select id from app_public.search_managed_users(null, 'admin', null, 'email', false)`,
      )
      expect(admins.rows.map((row) => row.id)).toEqual([
        ADMIN_ID,
        'other-admin',
      ])

      const invited = await client.query<{ id: string }>(
        `select id from app_public.search_managed_users(null, null, 'invited')`,
      )
      expect(invited.rows.map((row) => row.id)).toEqual(['invited'])
    }))
})

describe('set_user_role', () => {
  test('refuses your own account', () =>
    withAdminFixture(async (client) => {
      await expectPgError(
        client,
        `select app_public.set_user_role($1, 'user')`,
        [ADMIN_ID],
        'BL007',
      )
    }))

  test('refuses demoting the last active admin', () =>
    withAdminFixture(async (client) => {
      await client.query(`select app_public.ban_user('other-admin')`)
      await becomeAdmin(client, 'other-admin')
      await expectPgError(
        client,
        `select app_public.set_user_role($1, 'publisher')`,
        [ADMIN_ID],
        'BL008',
      )
    }))

  test('changes the role and audits it', () =>
    withAdminFixture(async (client) => {
      const { rows } = await client.query<{ role: string }>(
        `select (app_public.set_user_role('active', 'publisher')).role`,
      )
      expect(rows[0]?.role).toBe('publisher')

      const audit = await readAdminAudit<{
        action: string
        target_user_id: string
        detail: Record<string, string>
        user_id: string
      }>(client, () => becomeAdmin(client))
      expect(audit.filter((row) => row.target_user_id === 'active')).toEqual([
        expect.objectContaining({
          action: 'USER_ROLE_CHANGED',
          target_user_id: 'active',
          detail: {
            previousRole: 'user',
            role: 'publisher',
            name: 'active',
            email: 'active@test.com',
          },
          user_id: ADMIN_ID,
        }),
      ])
    }))

  test('the backend client role can apply an SSO role mapping', () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      await client.query(`select set_config('role', $1, true)`, [
        'rblocks_backend_client',
      ])
      await client.query(
        `select app_private.set_user_role('active', 'publisher')`,
      )

      const { rows } = await client.query<{ role: string }>(
        `select role from app_auth."user" where id = 'active'`,
      )
      expect(rows[0]?.role).toBe('publisher')
    }))
})

describe('ban_user and unban_user', () => {
  test('ban ends sessions and unban restores access', () =>
    withAdminFixture(async (client) => {
      await seedSession(client, 'active')
      await seedSession(client, 'active')
      await becomeAdmin(client)

      const banned = await client.query<{ status: string; ban_reason: string }>(
        `select status, ban_reason from app_public.ban_user('active', 'spam')`,
      )
      expect(banned.rows[0]).toEqual({ status: 'banned', ban_reason: 'spam' })

      const sessions = await client.query<{ n: number }>(
        `select count(*)::int as n from app_public.managed_session where user_id = 'active'`,
      )
      expect(sessions.rows[0]?.n).toBe(0)

      const restored = await client.query<{ status: string }>(
        `select status from app_public.unban_user('active')`,
      )
      expect(restored.rows[0]?.status).toBe('active')
    }))

  test('refuses banning yourself', () =>
    withAdminFixture(async (client) => {
      await expectPgError(
        client,
        `select app_public.ban_user($1)`,
        [ADMIN_ID],
        'BL007',
      )
    }))
})

describe('revoke_user_sessions', () => {
  test('reports how many sessions ended', () =>
    withAdminFixture(async (client) => {
      await seedSession(client, 'active')
      await becomeAdmin(client)
      const { rows } = await client.query<{ n: number }>(
        `select app_public.revoke_user_sessions('active') as n`,
      )
      expect(rows[0]?.n).toBe(1)
    }))
})

describe('revoke_invite and delete_user', () => {
  test('revoke_invite only withdraws pending invitations', () =>
    withAdminFixture(async (client) => {
      await expectPgError(
        client,
        `select app_public.revoke_invite('active')`,
        [],
        'BL009',
      )

      const { rows } = await client.query<{ ok: boolean }>(
        `select app_public.revoke_invite('expired') as ok`,
      )
      expect(rows[0]?.ok).toBe(true)
      const left = await client.query(
        `select 1 from app_public.managed_user where id = 'expired'`,
      )
      expect(left.rowCount).toBe(0)
    }))

  test('delete_user protects yourself and the last active admin', () =>
    withAdminFixture(async (client) => {
      await expectPgError(
        client,
        `select app_public.delete_user($1)`,
        [ADMIN_ID],
        'BL007',
      )

      await becomeAdmin(client, 'other-admin')
      await client.query(`select app_public.ban_user($1)`, [ADMIN_ID])
      await becomeAdmin(client)
      await expectPgError(
        client,
        `select app_public.delete_user('other-admin')`,
        [],
        'BL008',
      )
    }))

  test('delete_user removes the user with their sessions and audits it', () =>
    withAdminFixture(async (client) => {
      await seedSession(client, 'active')
      await becomeAdmin(client)
      const { rows } = await client.query<{ ok: boolean }>(
        `select app_public.delete_user('active') as ok`,
      )
      expect(rows[0]?.ok).toBe(true)

      const audit = await readAdminAudit<{
        action: string
        target_user_id: string | null
        detail: unknown
      }>(client, () => becomeAdmin(client))
      expect(audit.filter((row) => row.target_user_id === 'active')).toEqual([
        expect.objectContaining({
          action: 'USER_DELETED',
          target_user_id: 'active',
          detail: { name: 'active', email: 'active@test.com' },
        }),
      ])
    }))
})
