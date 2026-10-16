import type { PoolClient } from 'pg'

import { expect, test } from 'vitest'

import { seedPasskey, seedProvider, seedUser } from '../helpers/admin.js'
import { becomeOwner, withRootDb } from '../helpers/pg-session.js'

async function keeps(client: PoolClient, userId: string, accountId: string) {
  const { rows } = await client.query<{ keeps: boolean }>(
    'select app_private.keeps_sign_in_method($1, $2) as keeps',
    [userId, accountId],
  )
  return rows[0]?.keeps
}

test('a disabled provider is no way to sign in, an enabled passkey is', () =>
  withRootDb(async (client) => {
    await seedProvider(client, 'okta')
    await seedProvider(client, 'retired', { enabled: false })
    await seedUser(client, 'ada', { providers: ['okta', 'retired'] })
    await becomeOwner(client)
    await client.query(
      'update app_private.auth_settings set passkey_sign_in_enabled = true',
    )

    expect(await keeps(client, 'ada', 'ada-okta')).toBe(false)
    expect(await keeps(client, 'ada', 'ada-retired')).toBe(true)
    await seedPasskey(client, 'ada')
    expect(await keeps(client, 'ada', 'ada-okta')).toBe(true)
  }))

test('a provider that does not allow the email domain is no way to sign in', () =>
  withRootDb(async (client) => {
    await seedProvider(client, 'okta')
    await seedProvider(client, 'corp', { allowedDomains: ['example.com'] })
    await seedUser(client, 'bob', { providers: ['okta', 'corp'] })
    await becomeOwner(client)

    expect(await keeps(client, 'bob', 'bob-okta')).toBe(false)
  }))
