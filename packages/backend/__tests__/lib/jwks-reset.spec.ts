import { describe, expect, test } from 'vitest'

import { resetJwks } from '#lib/jwks/reset-jwks.js'

import { getAuthPool, setup, uniqueId } from '../helpers/utils.js'

setup()

describe('resetJwks', () => {
  test('deletes every stored signing key', async () => {
    await getAuthPool().query(
      `insert into "jwks" (id, "publicKey", "privateKey") values ($1, 'pub', 'enc')`,
      [uniqueId('jwks')],
    )

    expect(await resetJwks(getAuthPool())).toBeGreaterThanOrEqual(1)

    const { rows } = await getAuthPool().query(
      'select count(*)::int from "jwks"',
    )
    expect(rows[0].count).toBe(0)
  })
})
