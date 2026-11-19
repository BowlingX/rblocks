import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { purgeExpiredOauthTokens } from '#worker/tasks/purge-expired-oauth-tokens.js'
import { purgeExpiredSessions } from '#worker/tasks/purge-expired-sessions.js'
import { purgeExpiredVerifications } from '#worker/tasks/purge-expired-verifications.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { createTestUser, setup, uniqueId } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

const DAY = 24 * 3600

async function seedUser() {
  const user = await createTestUser(`${uniqueId('sweep')}@example.com`)
  return user.id
}

async function seedClient() {
  const clientId = uniqueId('sweep-client')
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthClient" ("id", "clientId", "redirectUris")
     values ($1, $2, '[]'::jsonb)`,
    [randomUUID(), clientId],
  )
  return clientId
}

async function seedSession(userId: string, expiresInSeconds: number) {
  const id = uniqueId('session')
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."session" ("id", "token", "userId", "expiresAt", "updatedAt")
     values ($1, $2, $3, now() + make_interval(secs => $4), now())`,
    [id, uniqueId('token'), userId, expiresInSeconds],
  )
  return id
}

async function seedVerification(expiresInSeconds: number) {
  const id = uniqueId('verification')
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."verification" ("id", "identifier", "value", "expiresAt")
     values ($1, $2, 'x', now() + make_interval(secs => $3))`,
    [id, uniqueId('identifier'), expiresInSeconds],
  )
  return id
}

async function seedAccessToken(
  clientId: string,
  userId: string,
  expiresInSeconds: number,
) {
  const id = randomUUID()
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthAccessToken"
       ("id", "token", "clientId", "userId", "expiresAt", "scopes")
     values ($1, $2, $3, $4, now() + make_interval(secs => $5), '["content:read"]'::jsonb)`,
    [id, uniqueId('access'), clientId, userId, expiresInSeconds],
  )
  return id
}

async function seedRefreshToken(
  clientId: string,
  userId: string,
  options: {
    expiresInSeconds: number
    revokedSecondsAgo?: number
    replayEndsInSeconds?: number
  },
) {
  const id = randomUUID()
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthRefreshToken"
       ("id", "token", "clientId", "userId", "expiresAt", "revoked",
        "rotationReplayResponse", "rotationReplayExpiresAt", "scopes")
     values ($1, $2, $3, $4, now() + make_interval(secs => $5),
       case when $6::int is null then null else now() - make_interval(secs => $6::int) end,
       case when $7::int is null then null else 'response' end,
       now() + make_interval(secs => $7::int),
       '["content:read"]'::jsonb)`,
    [
      id,
      uniqueId('refresh'),
      clientId,
      userId,
      options.expiresInSeconds,
      options.revokedSecondsAgo ?? null,
      options.replayEndsInSeconds ?? null,
    ],
  )
  return id
}

async function storedReplay(id: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ response: string | null }>(
    `select "rotationReplayResponse" as response
       from app_auth."oauthRefreshToken" where "id" = $1`,
    [id],
  )
  return rows[0]?.response
}

async function exists(table: string, id: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select 1 from app_auth."${table}" where "id" = $1`,
    [id],
  )
  return rows.length > 0
}

describe('expired auth row sweeps', () => {
  test('sessions go once past the retention grace, not at expiry', async () => {
    const userId = await seedUser()
    const [stale, justExpired, live] = await Promise.all([
      seedSession(userId, -3 * DAY),
      seedSession(userId, -60),
      seedSession(userId, 7 * DAY),
    ])

    await purgeExpiredSessions({}, buildPoolHelpers(getDbPool()))

    expect(await exists('session', stale)).toBe(false)
    expect(await exists('session', justExpired)).toBe(true)
    expect(await exists('session', live)).toBe(true)
  })

  test('spares an expired session while a token is still bound to it', async () => {
    const [userId, clientId] = await Promise.all([seedUser(), seedClient()])
    const [boundToAccess, boundToRefresh, unbound] = await Promise.all([
      seedSession(userId, -3 * DAY),
      seedSession(userId, -3 * DAY),
      seedSession(userId, -3 * DAY),
    ])
    await using owner = await openOwnerClient()
    await owner.client.query(
      `insert into app_auth."oauthAccessToken"
         ("id", "token", "clientId", "userId", "sessionId", "expiresAt", "scopes")
       values ($1, $2, $3, $4, $5, now() + interval '1 hour', '[]'::jsonb)`,
      [randomUUID(), uniqueId('access'), clientId, userId, boundToAccess],
    )
    await owner.client.query(
      `insert into app_auth."oauthRefreshToken"
         ("id", "token", "clientId", "userId", "sessionId", "expiresAt", "scopes")
       values ($1, $2, $3, $4, $5, now() + interval '20 days', '[]'::jsonb)`,
      [randomUUID(), uniqueId('refresh'), clientId, userId, boundToRefresh],
    )

    await purgeExpiredSessions({}, buildPoolHelpers(getDbPool()))

    // Deleting these would null the token's sessionId, and the provider only
    // enforces the session when that column is set.
    expect(await exists('session', boundToAccess)).toBe(true)
    expect(await exists('session', boundToRefresh)).toBe(true)
    expect(await exists('session', unbound)).toBe(false)
  })

  test('verifications go as soon as they expire', async () => {
    const [expired, live] = await Promise.all([
      seedVerification(-60),
      seedVerification(600),
    ])

    await purgeExpiredVerifications({}, buildPoolHelpers(getDbPool()))

    expect(await exists('verification', expired)).toBe(false)
    expect(await exists('verification', live)).toBe(true)
  })

  test('oauth tokens go once expired, and revoked-but-unexpired ones stay', async () => {
    const [userId, clientId] = await Promise.all([seedUser(), seedClient()])
    const [staleAccess, liveAccess] = await Promise.all([
      seedAccessToken(clientId, userId, -30 * DAY),
      seedAccessToken(clientId, userId, 3600),
    ])
    const [staleRefresh, rotatedRefresh, recentlyRevoked, liveRefresh] =
      await Promise.all([
        seedRefreshToken(clientId, userId, { expiresInSeconds: -30 * DAY }),
        // rotation leaves the old row revoked but not yet expired; it is what
        // detects a replayed token, so it must outlive its revocation
        seedRefreshToken(clientId, userId, {
          expiresInSeconds: 20 * DAY,
          revokedSecondsAgo: 30 * DAY,
        }),
        seedRefreshToken(clientId, userId, {
          expiresInSeconds: 20 * DAY,
          revokedSecondsAgo: 60,
        }),
        seedRefreshToken(clientId, userId, { expiresInSeconds: 30 * DAY }),
      ])

    await purgeExpiredOauthTokens({}, buildPoolHelpers(getDbPool()))

    expect(await exists('oauthAccessToken', staleAccess)).toBe(false)
    expect(await exists('oauthAccessToken', liveAccess)).toBe(true)
    expect(await exists('oauthRefreshToken', staleRefresh)).toBe(false)
    expect(await exists('oauthRefreshToken', rotatedRefresh)).toBe(true)
    expect(await exists('oauthRefreshToken', recentlyRevoked)).toBe(true)
    expect(await exists('oauthRefreshToken', liveRefresh)).toBe(true)
  })

  test('a stored refresh response goes once its reuse interval passed', async () => {
    const [userId, clientId] = await Promise.all([seedUser(), seedClient()])
    const rotated = { expiresInSeconds: 20 * DAY, revokedSecondsAgo: 90 }
    const [passed, open] = await Promise.all([
      seedRefreshToken(clientId, userId, {
        ...rotated,
        replayEndsInSeconds: -30,
      }),
      seedRefreshToken(clientId, userId, {
        ...rotated,
        replayEndsInSeconds: 30,
      }),
    ])

    await purgeExpiredOauthTokens({}, buildPoolHelpers(getDbPool()))

    expect(await storedReplay(passed)).toBeNull()
    expect(await storedReplay(open)).toBe('response')
  })
})
