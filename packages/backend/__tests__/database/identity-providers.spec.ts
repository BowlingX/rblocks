import { describe, expect, test } from 'vitest'

import { becomeAdmin, seedProvider, seedUser } from '../helpers/admin.js'
import {
  becomeAnonymous,
  becomeUser,
  withRootDb,
} from '../helpers/pg-session.js'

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
      await seedProvider(client, 'login', {
        secret: 'hunter2',
        allowedDomains: ['example.com'],
      })
      await becomeAdmin(client)
      const { rows } = await client.query(
        `select * from app_public.identity_provider where provider_id = 'login'`,
      )
      expect(rows[0]).toMatchObject({
        provider_id: 'login',
        client_id: 'login-client',
        has_client_secret: true,
        scopes: ['openid', 'email'],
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

  test('links an external account only to an existing provider', () =>
    withRootDb(async (client) => {
      await expect(
        seedUser(client, 'unlinked', { providers: ['deleted-idp'] }),
      ).rejects.toMatchObject({ code: '23503' })
    }))
})
