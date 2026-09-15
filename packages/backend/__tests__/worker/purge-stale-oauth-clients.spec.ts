import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { purgeStaleOauthClients } from '#worker/tasks/purge-stale-oauth-clients.js'

import { OAUTH_REDIRECT_URI } from '../helpers/oauth.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import { createTestUser, setup, uniqueId } from '../helpers/utils.js'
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

async function seedRefreshToken(
  clientId: string,
  userId: string,
  state: 'live' | 'expired' | 'revoked' = 'live',
) {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthRefreshToken"
       ("id", "token", "clientId", "userId", "expiresAt", "revoked", "scopes")
     values ($1, $2, $3, $4,
       now() + case when $5 = 'expired' then interval '-1 day' else interval '30 days' end,
       case when $5 = 'revoked' then now() else null end,
       $6)`,
    [
      randomUUID(),
      uniqueId('refresh'),
      clientId,
      userId,
      state,
      JSON.stringify(['content:read']),
    ],
  )
}

async function seedAccessToken(
  clientId: string,
  userId: string,
  state: 'live' | 'expired',
) {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthAccessToken"
       ("id", "token", "clientId", "userId", "expiresAt", "scopes")
     values ($1, $2, $3, $4,
       now() + case when $5 = 'expired' then interval '-1 day' else interval '1 hour' end,
       $6)`,
    [
      randomUUID(),
      uniqueId('access'),
      clientId,
      userId,
      state,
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

  test('purges a client whose tokens are all spent', async () => {
    const user = await createTestUser(`${uniqueId('spent')}@example.com`)
    const [expiredRefresh, revokedRefresh, expiredAccess] = await Promise.all([
      seedClient({ daysAgo: 31 }),
      seedClient({ daysAgo: 31 }),
      seedClient({ daysAgo: 31 }),
    ])
    await Promise.all([
      seedRefreshToken(expiredRefresh, user.id, 'expired'),
      // 1.7 rotates by writing a new row and revoking the old one, so a client
      // that ever refreshed would otherwise be pinned for good.
      seedRefreshToken(revokedRefresh, user.id, 'revoked'),
      seedAccessToken(expiredAccess, user.id, 'expired'),
    ])

    await purgeStaleOauthClients({}, buildPoolHelpers(getDbPool()))

    expect(await clientExists(expiredRefresh)).toBe(false)
    expect(await clientExists(revokedRefresh)).toBe(false)
    expect(await clientExists(expiredAccess)).toBe(false)
  })

  test('spares a client that still holds a live token', async () => {
    const user = await createTestUser(`${uniqueId('live')}@example.com`)
    const [liveRefresh, liveAccess] = await Promise.all([
      seedClient({ daysAgo: 31 }),
      seedClient({ daysAgo: 31 }),
    ])
    await Promise.all([
      seedRefreshToken(liveRefresh, user.id, 'live'),
      seedAccessToken(liveAccess, user.id, 'live'),
    ])

    await purgeStaleOauthClients({}, buildPoolHelpers(getDbPool()))

    expect(await clientExists(liveRefresh)).toBe(true)
    expect(await clientExists(liveAccess)).toBe(true)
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
