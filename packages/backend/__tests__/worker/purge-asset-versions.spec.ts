import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { purgeAssetVersions } from '#worker/tasks/purge-asset-versions.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow, seedAssetVersion } from '../helpers/storage.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

test('purgeAssetVersions removes the files replaced before the retention window', async () => {
  const assetId = randomUUID()
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id: assetId,
    state: 'ready',
    storageKey: `test/${assetId}-v3.png`,
    contentType: 'image/png',
    sizeBytes: 100,
  })
  const replacedDaysAgo = [31, 1, undefined]
  for (const [index, days] of replacedDaysAgo.entries()) {
    await seedAssetVersion(owner.client, {
      assetId,
      version: index + 1,
      storageKey: `test/${assetId}-v${index + 1}.png`,
      replacedDaysAgo: days,
    })
  }

  await purgeAssetVersions({}, buildPoolHelpers(getDbPool()))

  const { rows } = await owner.client.query<{ version: number }>(
    `select version from app_public.asset_version where asset_id = $1 order by version`,
    [assetId],
  )
  expect(rows.map((row) => row.version)).toEqual([2, 3])
})
