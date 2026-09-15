import { describe, expect, test } from 'vitest'

import {
  asOwner,
  becomeAdmin,
  seedProvider,
  seedUser,
} from '../helpers/admin.js'
import {
  becomeAnonymous,
  becomeUser,
  withRootDb,
} from '../helpers/pg-session.js'

const CONFIG = {
  issuer: 'https://login.example.com',
  clientId: 'cms',
  clientSecret: 'hunter2',
  pkce: true,
  scopes: ['openid', 'email', 'profile'],
  discoveryEndpoint:
    'https://login.example.com/.well-known/openid-configuration',
}

function upsert(
  client: import('pg').PoolClient,
  config: Record<string, unknown>,
  overrides: { enabled?: boolean; domains?: string[] } = {},
) {
  return client.query<{
    provider_id: string
    client_id: string
    has_client_secret: boolean
    scopes: string[]
    pkce: boolean
    enabled: boolean
    allowed_domains: string[]
  }>(
    `select * from app_private.upsert_identity_provider('p1', 'login', 'Login', $1, $2::jsonb, $3, null, $4)`,
    [
      CONFIG.issuer,
      JSON.stringify(config),
      overrides.domains ?? ['example.com'],
      overrides.enabled ?? true,
    ],
  )
}

async function storedSecret(client: import('pg').PoolClient) {
  return asOwner(
    client,
    async () => {
      const { rows } = await client.query<{ secret: string | null }>(
        `select ("oidcConfig"::jsonb)->>'clientSecret' as secret from app_auth."ssoProvider" where id = 'p1'`,
      )
      return rows[0]?.secret ?? null
    },
    () => becomeAdmin(client),
  )
}

describe('identity_provider', () => {
  test('is hidden without user_manage', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      await expect(
        client.query('select id from app_public.identity_provider'),
      ).rejects.toMatchObject({ code: '42501' })
    }))

  test('exposes the client id but never the secret', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      const { rows } = await upsert(client, CONFIG)
      expect(rows[0]).toMatchObject({
        provider_id: 'login',
        client_id: 'cms',
        has_client_secret: true,
        scopes: ['openid', 'email', 'profile'],
        pkce: true,
        allowed_domains: ['example.com'],
      })
      expect(JSON.stringify(rows[0])).not.toContain('hunter2')

      const columns = await client.query<{ column_name: string }>(
        `select column_name from information_schema.columns
         where table_schema = 'app_public' and table_name = 'identity_provider'`,
      )
      expect(columns.rows.map((row) => row.column_name)).not.toContain(
        'oidc_config',
      )
    }))

  test('an update without a secret keeps the stored one', () =>
    withRootDb(async (client) => {
      await becomeAdmin(client)
      await upsert(client, CONFIG)

      const { clientSecret, ...withoutSecret } = CONFIG
      await upsert(client, { ...withoutSecret, clientId: 'cms-2' })
      expect(await storedSecret(client)).toBe(clientSecret)

      await upsert(client, { ...CONFIG, clientSecret: 'rotated' })
      expect(await storedSecret(client)).toBe('rotated')
    }))

  test('public list shows enabled providers to anonymous callers', () =>
    withRootDb(async (client) => {
      await seedProvider(client, 'okta')
      await seedProvider(client, 'azure', { enabled: false })
      await becomeAnonymous(client)
      const { rows } = await client.query<{
        provider_id: string
        display_name: string
      }>(`select * from app_public.public_identity_providers()`)
      expect(rows).toEqual([{ provider_id: 'okta', display_name: 'OKTA' }])
    }))

  test('deleting a provider unlinks its accounts', () =>
    withRootDb(async (client) => {
      await seedProvider(client, 'okta')
      await seedUser(client, 'linked', {
        withPassword: true,
        providers: ['okta'],
      })
      await becomeAdmin(client)

      const { rows } = await client.query<{ ok: boolean }>(
        `select app_public.delete_identity_provider('okta') as ok`,
      )
      expect(rows[0]?.ok).toBe(true)

      const user = await client.query<{
        linked_provider_ids: string[]
        has_password: boolean
      }>(
        `select linked_provider_ids, has_password from app_public.managed_user where id = 'linked'`,
      )
      expect(user.rows[0]).toEqual({
        linked_provider_ids: [],
        has_password: true,
      })
    }))
})
