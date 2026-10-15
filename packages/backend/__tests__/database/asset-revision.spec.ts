import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { becomeOwner, becomeUser, withRootDb } from '../helpers/pg-session.js'
import { seedAssetRow } from '../helpers/storage.js'

async function seedReadyAsset(client: PoolClient) {
  const id = randomUUID()
  await becomeOwner(client)
  await seedAssetRow(client, {
    id,
    state: 'ready',
    storageKey: `assets/${id}`,
    contentType: 'image/png',
    sizeBytes: 50,
  })
  await becomeUser(client)
  return id
}

function updateAltText(
  client: PoolClient,
  id: string,
  altText: string,
  revision: number,
) {
  return client.query<{ revision: number }>(
    `select revision from app_public.update_asset_metadata(
       $1, $2, '{}', '{}', null, false, null, $3
     )`,
    [id, altText, revision],
  )
}

describe('asset revision', () => {
  test('a save at a stale revision fails and an unchanged one keeps it', () =>
    withRootDb(async (client) => {
      const id = await seedReadyAsset(client)

      const saved = await updateAltText(client, id, 'A photo', 1)
      expect(saved.rows[0]?.revision).toBe(2)
      const unchanged = await updateAltText(client, id, 'A photo', 2)
      expect(unchanged.rows[0]?.revision).toBe(2)

      await client.query('savepoint stale')
      await expect(updateAltText(client, id, 'Mine', 1)).rejects.toMatchObject({
        code: 'BL021',
        detail: '2',
      })
      await client.query('rollback to savepoint stale')
    }))

  test('classification moves the revision only when it fills something in', () =>
    withRootDb(async (client) => {
      const id = await seedReadyAsset(client)
      await becomeOwner(client)
      const classify = () =>
        client.query<{ revision: number }>(
          `select revision from app_private.set_asset_classification(
             $1, 'Detected', '{beach}', 'p', 'm', 'completed'
           )`,
          [id],
        )

      expect((await classify()).rows[0]?.revision).toBe(2)
      expect((await classify()).rows[0]?.revision).toBe(2)
    }))
})
