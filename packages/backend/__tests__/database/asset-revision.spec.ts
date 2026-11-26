import { describe, expect, test } from 'vitest'

import { expectPgError } from '../helpers/admin.js'
import { becomeOwner, withRootDb } from '../helpers/pg-session.js'
import { seedImageAsset } from '../helpers/storage.js'

const UPDATE_ALT_TEXT = `select revision from app_public.update_asset_metadata(
  $1, $2, '{}', '{}', null, false, null, $3
)`

describe('asset revision', () => {
  test('a save at a stale revision fails and an unchanged one keeps it', () =>
    withRootDb(async (client) => {
      const id = await seedImageAsset(client)

      const saved = await client.query(UPDATE_ALT_TEXT, [id, 'A photo', 1])
      expect(saved.rows[0]?.revision).toBe(2)
      const unchanged = await client.query(UPDATE_ALT_TEXT, [id, 'A photo', 2])
      expect(unchanged.rows[0]?.revision).toBe(2)

      await expectPgError(
        client,
        UPDATE_ALT_TEXT,
        [id, 'Mine', 1],
        'BL021',
        '2',
      )
    }))

  test('classification moves the revision only when it fills something in', () =>
    withRootDb(async (client) => {
      const id = await seedImageAsset(client)
      await becomeOwner(client)
      const classify = () =>
        client.query<{ revision: number }>(
          `select revision from app_private.set_asset_classification(
             $1, 'Detected', '{beach}', 'p', 'm', 'completed'
           )`,
          [id],
        )

      expect((await classify()).rows[0]?.revision).toBe(2)
      await client.query(
        `update app_public.asset set classification_status = 'pending' where id = $1`,
        [id],
      )
      expect((await classify()).rows[0]?.revision).toBe(2)
    }))
})
