import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  becomeAdmin,
  expectPgError,
  readAdminAudit,
  seedUser,
} from '../helpers/admin.js'
import {
  becomeAnonymous,
  becomeUser,
  withRootDb,
} from '../helpers/pg-session.js'

const USER = 'apps-user'

async function seedClient(client: PoolClient, clientId: string) {
  await client.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", name, "redirectUris", "grantTypes", scopes, metadata, "createdAt", "updatedAt")
     values ($1, $1, $1, '[]'::jsonb, '["authorization_code"]'::jsonb, '[]'::jsonb, '{"provisioned":true}'::jsonb, now(), now())`,
    [clientId],
  )
}

async function seedGrants(client: PoolClient) {
  await seedUser(client, USER)
  await seedUser(client, 'apps-other')
  for (const clientId of ['consented', 'first-party', 'unrelated']) {
    await seedClient(client, clientId)
  }
  await client.query(
    `insert into app_auth."oauthConsent" (id, "clientId", "userId", scopes)
     values ('c-1', 'consented', $1, '["content:read"]'::jsonb),
            ('c-2', 'unrelated', 'apps-other', '["content:read"]'::jsonb)`,
    [USER],
  )
  await client.query(
    `insert into app_auth."oauthRefreshToken" (id, token, "clientId", "userId", "expiresAt", scopes)
     values ('rt-c', 'rt-c', 'consented', $1, now() + interval '1 day', '["content:read"]'::jsonb),
            ('rt-fp', 'rt-fp', 'first-party', $1, now() + interval '1 day', '["content:read","content:write"]'::jsonb),
            ('rt-u', 'rt-u', 'unrelated', 'apps-other', now() + interval '1 day', '["content:read"]'::jsonb)`,
    [USER],
  )
}

const signIn = (client: PoolClient) =>
  becomeUser(client, USER, `${USER}@test.com`, USER, 'user')

async function revokedTokens(client: PoolClient) {
  await client.query('reset role')
  const { rows } = await client.query<{ id: string }>(
    `select id from app_auth."oauthRefreshToken" where revoked is not null order by id`,
  )
  return rows.map((row) => row.id)
}

describe('authorized_app', () => {
  test('lists what the signed-in user authorized, consented or first-party, and nobody else', () =>
    withRootDb(async (client) => {
      await seedGrants(client)
      await signIn(client)
      const { rows } = await client.query(
        `select client_id, scopes, last_used_at is not null as used
           from app_public.authorized_app order by client_id`,
      )
      expect(rows).toEqual([
        {
          client_id: 'consented',
          scopes: ['content:read'],
          used: true,
        },
        {
          client_id: 'first-party',
          scopes: ['content:read', 'content:write'],
          used: true,
        },
      ])
    }))

  test('refuses delegated access tokens and anonymous callers', () =>
    withRootDb(async (client) => {
      await seedGrants(client)
      await signIn(client)
      await client.query(
        `select set_config('jwt.claims.client_id', 'consented', true)`,
      )
      const list = 'select client_id from app_public.authorized_app'
      await expectPgError(client, list, [], '42501')
      await expectPgError(
        client,
        'select app_public.revoke_app_access($1)',
        ['first-party'],
        '42501',
      )
      await becomeAnonymous(client)
      await expectPgError(client, list, [], '42501')
    }))

  test('revoking ends the grant, consented or first-party, and leaves other users alone', () =>
    withRootDb(async (client) => {
      await seedGrants(client)
      await signIn(client)
      const revoke = async (clientId: string) => {
        const { rows } = await client.query<{ ok: boolean }>(
          'select app_public.revoke_app_access($1) as ok',
          [clientId],
        )
        return rows[0]?.ok
      }

      expect(await revoke('consented')).toBe(true)
      expect(await revoke('first-party')).toBe(true)
      expect(await revoke('unrelated')).toBe(false)
      const left = await client.query(
        'select client_id from app_public.authorized_app',
      )
      expect(left.rowCount).toBe(0)

      expect(await revokedTokens(client)).toEqual(['rt-c', 'rt-fp'])
      const audit = await readAdminAudit<{
        action: string
        target_client_id: string
      }>(client, () => becomeAdmin(client))
      expect(
        audit
          .filter((row) => row.action === 'OAUTH_CONSENT_REVOKED')
          .map((row) => row.target_client_id)
          .toSorted(),
      ).toEqual(['consented', 'first-party'])
    }))
})
