import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeOwner, becomeUser, withRootDb } from '../helpers/pg-session.js'

async function seedClient(
  client: PoolClient,
  clientId: string,
  name: string,
): Promise<void> {
  await client.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", name, icon, "redirectUris")
     values ($1, $1, $2, 'https://attacker.example/pixel.png', '[]'::jsonb)`,
    [clientId, name],
  )
}

async function actAsClient(client: PoolClient, clientId: string | null) {
  await client.query(
    `select set_config('jwt.claims.client_id', $1::text, true)`,
    [clientId ?? ''],
  )
}

describe('oauth_client_profile', () => {
  test('is readable by app_user without app_auth access', async () => {
    await withRootDb(async (client) => {
      await becomeOwner(client)
      await seedClient(client, 'client-readable', 'Readable Client')
      await becomeUser(client)

      const { rows } = await client.query<{ name: string }>(
        `select name from app_public.oauth_client_profile where "clientId" = $1`,
        ['client-readable'],
      )
      expect(rows[0]?.name).toBe('Readable Client')

      // The view is the only route in — reading the base table directly must
      // still fail, so the grant did not widen app_auth for the app role.
      await expect(
        client.query(`select 1 from app_auth."oauthClient"`),
      ).rejects.toThrow(/permission denied/iu)
    })
  })

  test('exposes only the client id and name', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const { rows } = await client.query<{ column_name: string }>(
        `select column_name from information_schema.columns
          where table_schema = 'app_public'
            and table_name = 'oauth_client_profile'
          order by column_name`,
      )
      expect(rows.map((r) => r.column_name)).toEqual(['clientId', 'name'])
    })
  })
})

describe('current_client', () => {
  test('resolves the client behind a delegated token', async () => {
    await withRootDb(async (client) => {
      await becomeOwner(client)
      await seedClient(client, 'client-acting', 'Acting Client')
      await becomeUser(client)
      await actAsClient(client, 'client-acting')

      const { rows } = await client.query<{
        clientId: string | null
        name: string | null
      }>(
        `select ("clientId") as "clientId", name from app_public.current_client()`,
      )
      expect(rows[0]).toEqual({
        clientId: 'client-acting',
        name: 'Acting Client',
      })
    })
  })

  test('is null for a first-party session', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await actAsClient(client, null)

      const { rows } = await client.query<{ empty: boolean }>(
        `select app_public.current_client() is null as empty`,
      )
      expect(rows[0]!.empty).toBe(true)
    })
  })

  test('is null when the acting client no longer exists', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await actAsClient(client, 'client-deleted')

      const { rows } = await client.query<{ empty: boolean }>(
        `select app_public.current_client() is null as empty`,
      )
      expect(rows[0]!.empty).toBe(true)
    })
  })
})
