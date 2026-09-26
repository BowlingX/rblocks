import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeAdmin, expectPgError, seedUser } from '../helpers/admin.js'
import { becomeOwner, becomeUser, withRootDb } from '../helpers/pg-session.js'

const NO_DATA_FOUND = 'P0002'
const INSUFFICIENT_PRIVILEGE = '42501'
const UNIQUE_VIOLATION = '23505'

async function seedClient(
  client: PoolClient,
  clientId: string,
  options: { grantTypes?: string[]; provisioned?: boolean; name?: string } = {},
) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", name, "redirectUris", "grantTypes", scopes, metadata, "createdAt", "updatedAt")
     values ($1, $1, 'hashed', $2, '[]'::jsonb, $3::jsonb, '["content:read"]'::jsonb, $4::jsonb, now(), now())`,
    [
      clientId,
      options.name ?? null,
      JSON.stringify(options.grantTypes ?? ['client_credentials']),
      options.provisioned === false
        ? null
        : JSON.stringify({ provisioned: true }),
    ],
  )
}

async function identityOf(client: PoolClient, id: string) {
  const { rows } = await client.query<{
    name: string
    email: string
    role: string
    banned: boolean
    ban_reason: string | null
  }>(
    `select name, email::text, role, banned, "banReason" as ban_reason
       from app_auth."user" where id = $1`,
    [id],
  )
  return rows[0] ?? null
}

describe('service identities', () => {
  test('exist for provisioned machine clients only and follow the client name', () =>
    withRootDb(async (client) => {
      await seedClient(client, 'importer', { name: 'Importer' })
      await seedClient(client, 'intranet', {
        grantTypes: ['authorization_code'],
      })
      await seedClient(client, 'connector', { provisioned: false })

      expect(await identityOf(client, 'importer')).toEqual({
        name: 'Importer',
        email: 'importer@machine.invalid',
        role: 'service',
        banned: false,
        ban_reason: null,
      })
      expect(await identityOf(client, 'intranet')).toBeNull()
      expect(await identityOf(client, 'connector')).toBeNull()

      await client.query(
        `update app_auth."oauthClient" set name = 'Nightly importer' where "clientId" = 'importer'`,
      )
      expect(await identityOf(client, 'importer')).toMatchObject({
        name: 'Nightly importer',
      })
    }))

  test('outlive their deleted client, keeping what they did, and revive with it', () =>
    withRootDb(async (client) => {
      await seedClient(client, 'importer')
      await client.query(
        `insert into app_public.audit_log (action, entity_type, entity_id, user_id)
         values ('TEMPLATE_CREATED', 'template', uuidv7(), 'importer')`,
      )

      await client.query(
        `delete from app_auth."oauthClient" where "clientId" = 'importer'`,
      )
      expect(await identityOf(client, 'importer')).toMatchObject({
        banned: true,
        ban_reason: 'OAuth client deleted',
      })
      const { rows } = await client.query(
        `select 1 from app_public.audit_log where user_id = 'importer'`,
      )
      expect(rows).toHaveLength(1)

      await seedClient(client, 'importer')
      expect(await identityOf(client, 'importer')).toMatchObject({
        banned: false,
      })
    }))

  test('never sign in, whichever path creates the session, account or passkey', () =>
    withRootDb(async (client) => {
      await seedClient(client, 'importer')

      await expectPgError(
        client,
        `insert into app_auth."session" (id, token, "userId", "expiresAt", "createdAt", "updatedAt")
         values ('s', 's', 'importer', now() + interval '1 day', now(), now())`,
        [],
        INSUFFICIENT_PRIVILEGE,
      )
      await expectPgError(
        client,
        `insert into app_auth."account" (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
         values ('a', 'importer', 'okta', 'importer', now(), now())`,
        [],
        INSUFFICIENT_PRIVILEGE,
      )
      await expectPgError(
        client,
        `insert into app_auth."passkey" (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
         values ('p', 'pk', 'importer', 'cred', 0, 'singleDevice', false, now())`,
        [],
        INSUFFICIENT_PRIVILEGE,
      )
    }))

  test('stay out of user management', () =>
    withRootDb(async (client) => {
      await seedClient(client, 'importer')
      await becomeAdmin(client)

      const { rows } = await client.query(
        `select id from app_public.managed_user where id = 'importer'`,
      )
      expect(rows).toEqual([])
      for (const call of [
        `select app_public.set_user_role('importer', 'admin')`,
        `select app_public.ban_user('importer')`,
        `select app_public.unban_user('importer')`,
        `select app_public.revoke_user_sessions('importer')`,
      ]) {
        await expectPgError(client, call, [], NO_DATA_FOUND)
      }
      const deleted = await client.query<{ ok: boolean }>(
        `select app_public.delete_user('importer') as ok`,
      )
      expect(deleted.rows[0]?.ok).toBe(false)
    }))

  test('cannot take over the id of a user account', () =>
    withRootDb(async (client) => {
      await seedUser(client, 'alice')
      await expectPgError(
        client,
        `insert into app_auth."oauthClient"
           (id, "clientId", "clientSecret", "redirectUris", "grantTypes", scopes, metadata, "createdAt", "updatedAt")
         values ('alice', 'alice', 'hashed', '[]'::jsonb, '["client_credentials"]'::jsonb, '[]'::jsonb,
           '{"provisioned": true}'::jsonb, now(), now())`,
        [],
        UNIQUE_VIOLATION,
      )
    }))

  test('show up as machine actors to anyone who reads the audit log', () =>
    withRootDb(async (client) => {
      await seedClient(client, 'importer', { name: 'Nightly importer' })
      await seedUser(client, 'nina')
      await becomeAdmin(client)

      const { rows } = await client.query<{ id: string; kind: string }>(
        `select id, kind from app_public.search_actors('nightly')`,
      )
      expect(rows).toEqual([{ id: 'importer', kind: 'machine' }])
      const profile = await client.query<{ kind: string }>(
        `select kind from app_public.user_profile where id = 'nina'`,
      )
      expect(profile.rows[0]?.kind).toBe('user')

      await becomeOwner(client)
      await becomeUser(client, 'nina', 'nina@test.com', 'nina', 'user')
      await expectPgError(
        client,
        `select * from app_public.search_actors('nightly')`,
        [],
        INSUFFICIENT_PRIVILEGE,
      )
    }))
})
