import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { purgeStaleOauthClients } from '#worker/tasks/purge-stale-oauth-clients.js'

import { OAUTH_REDIRECT_URI } from '../helpers/oauth.js'
import {
  createTestUser,
  openOwnerClient,
  setup,
  uniqueId,
} from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

interface SeedOptions {
  daysAgo: number
  userId?: string
  provisioned?: boolean
}

async function seedClient(options: SeedOptions): Promise<string> {
  const clientId = uniqueId('purge-client')
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthClient"
       ("id", "clientId", "redirectUris", "metadata", "userId", "createdAt")
     values ($1, $2, $3, $4::jsonb, $5, now() - make_interval(days => $6))`,
    [
      randomUUID(),
      clientId,
      JSON.stringify([OAUTH_REDIRECT_URI]),
      JSON.stringify(options.provisioned ? { provisioned: true } : {}),
      options.userId ?? null,
      options.daysAgo,
    ],
  )
  return clientId
}

async function seedConsent(clientId: string) {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthConsent" ("id", "clientId", "scopes")
     values ($1, $2, $3)`,
    [randomUUID(), clientId, JSON.stringify(['content:read'])],
  )
}

async function seedRefreshToken(clientId: string, userId: string) {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthRefreshToken"
       ("id", "token", "clientId", "userId", "expiresAt", "scopes")
     values ($1, $2, $3, $4, now() + interval '30 days', $5)`,
    [
      randomUUID(),
      uniqueId('refresh'),
      clientId,
      userId,
      JSON.stringify(['content:read']),
    ],
  )
}

async function clientExists(clientId: string): Promise<boolean> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select 1 from app_auth."oauthClient" where "clientId" = $1`,
    [clientId],
  )
  return rows.length > 0
}

describe('purgeStaleOauthClients task', () => {
  test('purges abandoned anonymous registrations past retention', async () => {
    const [stale, recent] = await Promise.all([
      seedClient({ daysAgo: 31 }),
      seedClient({ daysAgo: 1 }),
    ])

    await purgeStaleOauthClients({}, buildPoolHelpers(getDbPool()))

    const [staleExists, recentExists] = await Promise.all([
      clientExists(stale),
      clientExists(recent),
    ])
    expect(staleExists).toBe(false)
    expect(recentExists).toBe(true)
  })

  test('spares clients a user consented to or authenticated against', async () => {
    const [consented, refreshed] = await Promise.all([
      seedClient({ daysAgo: 31 }).then(async (clientId) => {
        await seedConsent(clientId)
        return clientId
      }),
      seedClient({ daysAgo: 31 }).then(async (clientId) => {
        const user = await createTestUser(`${uniqueId('purge')}@example.com`)
        await seedRefreshToken(clientId, user.id)
        return clientId
      }),
    ])

    await purgeStaleOauthClients({}, buildPoolHelpers(getDbPool()))

    const [consentedExists, refreshedExists] = await Promise.all([
      clientExists(consented),
      clientExists(refreshed),
    ])
    expect(consentedExists).toBe(true)
    expect(refreshedExists).toBe(true)
  })

  test('spares clients owned by a user or provisioned by an operator', async () => {
    const user = await createTestUser(`${uniqueId('owner')}@example.com`)
    const [owned, provisioned] = await Promise.all([
      seedClient({ daysAgo: 31, userId: user.id }),
      seedClient({ daysAgo: 31, provisioned: true }),
    ])

    await purgeStaleOauthClients({}, buildPoolHelpers(getDbPool()))

    const [ownedExists, provisionedExists] = await Promise.all([
      clientExists(owned),
      clientExists(provisioned),
    ])
    expect(ownedExists).toBe(true)
    expect(provisionedExists).toBe(true)
  })
})
