import { describe, expect, test } from 'vitest'

import { purgeExpiredClientAssertions } from '#worker/tasks/purge-expired-client-assertions.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { setup, uniqueId } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

async function seedAssertion(expiresInDays: number) {
  const id = uniqueId('assertion')
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_auth."oauthClientAssertion" ("id", "expiresAt")
     values ($1, now() + make_interval(days => $2))`,
    [id, expiresInDays],
  )
  return id
}

async function assertionExists(id: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select 1 from app_auth."oauthClientAssertion" where "id" = $1`,
    [id],
  )
  return rows.length > 0
}

describe('purgeExpiredClientAssertions task', () => {
  test('purges expired replay rows and spares live ones', async () => {
    const expired = await seedAssertion(-1)
    const live = await seedAssertion(1)

    await purgeExpiredClientAssertions({}, buildPoolHelpers(getDbPool()))

    expect(await assertionExists(expired)).toBe(false)
    expect(await assertionExists(live)).toBe(true)
  })
})
