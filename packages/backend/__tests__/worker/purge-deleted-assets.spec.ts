import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { getStorage } from '#lib/storage/index.js'
import { purgeDeletedAssets } from '#worker/tasks/purge-deleted-assets.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  ensureTestBucket,
  seedAssetRow,
  uploadFixture,
} from '../helpers/storage.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

async function seedDeletedAsset(daysAgo: number): Promise<{
  id: string
  storageKey: string
}> {
  const id = randomUUID()
  const storageKey = `test/${id}.png`
  await uploadFixture(storageKey, 'tiny.png', 'image/png')
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'ready',
    storageKey,
    contentType: 'image/png',
    sizeBytes: 203,
    deletedAt: new Date(
      Date.now() - daysAgo * 24 * 60 * 60 * 1000,
    ).toISOString(),
  })
  return { id, storageKey }
}

async function assetExists(id: string): Promise<boolean> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select 1 from app_public.asset where id = $1`,
    [id],
  )
  return rows.length > 0
}

describe('purgeDeletedAssets task', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  test('hard-deletes assets past the retention window together with their objects', async () => {
    const old = await seedDeletedAsset(31)
    const recent = await seedDeletedAsset(1)

    await purgeDeletedAssets({}, buildPoolHelpers(getDbPool()))

    await using owner = await openOwnerClient()
    const { rows: jobs } = await owner.client.query(
      `select 1 from graphile_worker._private_jobs
       where payload::text like $1`,
      [`%${old.storageKey}%`],
    )
    expect(jobs).toHaveLength(1)

    expect(await assetExists(old.id)).toBe(false)
    expect(await assetExists(recent.id)).toBe(true)
    expect(await getStorage().head(recent.storageKey)).not.toBeNull()
  })

  test('spares assets whose soft-delete marker was cleared before the run', async () => {
    const relinked = await seedDeletedAsset(31)
    await using owner = await openOwnerClient()
    await owner.client.query(
      `update app_public.asset set deleted_at = null where id = $1`,
      [relinked.id],
    )

    await purgeDeletedAssets({}, buildPoolHelpers(getDbPool()))

    expect(await assetExists(relinked.id)).toBe(true)
    expect(await getStorage().head(relinked.storageKey)).not.toBeNull()
  })
})
