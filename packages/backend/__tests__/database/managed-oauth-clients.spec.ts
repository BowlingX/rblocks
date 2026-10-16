import { describe, expect, test } from 'vitest'

import {
  becomeAdmin,
  expectPgError,
  readAdminAudit,
  seedUser,
} from '../helpers/admin.js'
import { becomeOwner, becomeUser, withRootDb } from '../helpers/pg-session.js'

async function seedClient(
  client: import('pg').PoolClient,
  clientId: string,
  options: {
    provisioned?: boolean
    grantTypes?: string[]
    userId?: string
  } = {},
) {
  await client.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", name, "redirectUris", "grantTypes", scopes, metadata, "userId", "createdAt", "updatedAt")
     values ($1, $1, 'hashed', $1, '[]'::jsonb, $2::jsonb, '["content:read"]'::jsonb, $3::jsonb, $4, now(), now())`,
    [
      clientId,
      JSON.stringify(options.grantTypes ?? ['authorization_code']),
      options.provisioned ? JSON.stringify({ provisioned: true }) : null,
      options.userId ?? null,
    ],
  )
}

async function seedFixture(client: import('pg').PoolClient) {
  await seedUser(client, 'registrant', { withPassword: true })
  await seedClient(client, 'machine', {
    provisioned: true,
    grantTypes: ['client_credentials'],
  })
  await seedClient(client, 'app', { provisioned: true })
  await seedClient(client, 'agent', { userId: 'registrant' })
  await client.query(
    `insert into app_auth."oauthRefreshToken" (id, token, "clientId", "userId", "expiresAt", scopes)
     values ('rt-1', 'rt-1', 'agent', 'registrant', now() + interval '1 day', '["content:read"]'::jsonb)`,
  )
}

describe('managed_oauth_client', () => {
  test('is hidden without user_manage', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      await expect(
        client.query('select client_id from app_public.managed_oauth_client'),
      ).rejects.toMatchObject({ code: '42501' })
    }))

  test('audits every client that appears, registrant included', () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      const audit = await readAdminAudit<{
        action: string
        target_client_id: string
        detail: { kind: string }
      }>(client, () => becomeAdmin(client))
      expect(
        audit
          .filter((row) => row.action === 'OAUTH_CLIENT_CREATED')
          .map((row) => [row.target_client_id, row.detail.kind]),
      ).toEqual([
        ['machine', 'machine'],
        ['app', 'app'],
        ['agent', 'self_registered'],
      ])
    }))

  test('derives the client kind and owner', () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      await becomeAdmin(client)
      const { rows } = await client.query<{
        client_id: string
        kind: string
        owner_user_id: string | null
        has_secret: boolean
      }>(
        `select client_id, kind, owner_user_id, has_secret from app_public.managed_oauth_client order by client_id`,
      )
      expect(rows).toEqual([
        {
          client_id: 'agent',
          kind: 'self_registered',
          owner_user_id: 'registrant',
          has_secret: true,
        },
        {
          client_id: 'app',
          kind: 'app',
          owner_user_id: null,
          has_secret: true,
        },
        {
          client_id: 'machine',
          kind: 'machine',
          owner_user_id: null,
          has_secret: true,
        },
      ])
    }))

  test('disabling a client revokes its tokens and deleting removes it', () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      await becomeAdmin(client)

      const disabled = await client.query<{ disabled: boolean }>(
        `select (app_public.set_oauth_client_disabled('agent', true)).disabled`,
      )
      expect(disabled.rows[0]?.disabled).toBe(true)

      await client.query('reset all')
      await client.query('set role to rblocks_backend_owner')
      const tokens = await client.query<{ revoked: string | null }>(
        `select revoked from app_auth."oauthRefreshToken" where id = 'rt-1'`,
      )
      expect(tokens.rows[0]?.revoked).not.toBeNull()
      await becomeAdmin(client)

      const deleted = await client.query<{ ok: boolean }>(
        `select app_public.delete_oauth_client('agent') as ok`,
      )
      expect(deleted.rows[0]?.ok).toBe(true)
      const left = await client.query(
        `select 1 from app_public.managed_oauth_client where client_id = 'agent'`,
      )
      expect(left.rowCount).toBe(0)
    }))

  test('refuses tokens of a disabled client and refresh tokens from a sign-in before a revoke', () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      await becomeAdmin(client)
      await client.query(
        `select app_public.set_oauth_client_disabled('agent', true)`,
      )
      await client.query(`select app_public.revoke_user_sessions('registrant')`)
      await becomeOwner(client)
      const insertToken = `insert into app_auth."oauthRefreshToken" (id, token, "clientId", "userId", "expiresAt", scopes, "authTime")
        values ($1, $1, $2, 'registrant', now() + interval '1 day', '[]'::jsonb, now() + $3::interval)`

      await expectPgError(
        client,
        insertToken,
        ['rt-disabled', 'agent', '1 second'],
        '42501',
      )
      await expectPgError(
        client,
        insertToken,
        ['rt-before', 'app', '-1 minute'],
        '42501',
      )
      await client.query(insertToken, ['rt-after', 'app', '1 second'])
    }))

  test("revoking a consent ends that grant and leaves the user's other apps alone", () =>
    withRootDb(async (client) => {
      await seedFixture(client)
      await becomeOwner(client)
      await client.query(
        `insert into app_auth."oauthConsent" (id, "clientId", "userId", scopes)
         values ('c-agent', 'agent', 'registrant', '[]'::jsonb), ('c-app', 'app', 'registrant', '[]'::jsonb)`,
      )
      await client.query(
        `insert into app_auth."oauthRefreshToken" (id, token, "clientId", "userId", "expiresAt", scopes)
         values ('rt-app', 'rt-app', 'app', 'registrant', now() + interval '1 day', '[]'::jsonb)`,
      )
      const code = (clientId: string) =>
        JSON.stringify({
          type: 'authorization_code',
          query: { client_id: clientId },
          userId: 'registrant',
        })
      await client.query(
        `insert into app_auth."verification" (id, identifier, value, "expiresAt")
         values ('code-agent', 'code-agent', $1, now() + interval '10 minutes'),
                ('code-app', 'code-app', $2, now() + interval '10 minutes'),
                ('reset', 'reset-password:x', 'registrant', now() + interval '1 hour')`,
        [code('agent'), code('app')],
      )

      await client.query(
        `delete from app_auth."oauthConsent" where id = 'c-agent'`,
      )

      const tokens = await client.query<{ id: string; revoked: boolean }>(
        `select id, revoked is not null as revoked from app_auth."oauthRefreshToken"
          where id in ('rt-1', 'rt-app') order by id`,
      )
      expect(tokens.rows).toEqual([
        { id: 'rt-1', revoked: true },
        { id: 'rt-app', revoked: false },
      ])
      const codes = await client.query<{ id: string }>(
        `select id from app_auth."verification"
          where id in ('code-agent', 'code-app', 'reset') order by id`,
      )
      expect(codes.rows.map((row) => row.id)).toEqual(['code-app', 'reset'])

      const insertToken = `insert into app_auth."oauthRefreshToken" (id, token, "clientId", "userId", "expiresAt", scopes, "createdAt")
        values ($1, $1, 'agent', 'registrant', now() + interval '1 day', '[]'::jsonb, now() + $2::interval)`
      await expectPgError(
        client,
        insertToken,
        ['rt-before', '0 seconds'],
        '42501',
      )
      await client.query(insertToken, ['rt-after', '1 second'])
    }))
})
