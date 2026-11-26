import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { expectPgError } from '../helpers/admin.js'
import {
  addAssetNode,
  deleteAssetNode,
  purgeAssetNode,
} from '../helpers/asset-tree.js'
import { becomeUser, withOwner, withUser } from '../helpers/pg-session.js'
import {
  BEGIN_ASSET_REPLACEMENT,
  beginAssetReplacement,
  deletionJobs,
  existingAssets,
  processAssetUpload,
  seedImageAsset,
} from '../helpers/storage.js'

async function process(client: PoolClient, stagingId: string) {
  const assetId = await processAssetUpload(client, stagingId)
  await becomeUser(client)
  return assetId
}

async function replace(client: PoolClient, assetId: string, filename?: string) {
  await process(client, await beginAssetReplacement(client, assetId, filename))
}

const WEBP = ['new.webp', 'image/webp', 'image']

function expectReplacementRefused(
  client: PoolClient,
  assetId: string,
  code: string,
  file = WEBP,
) {
  return expectPgError(
    client,
    BEGIN_ASSET_REPLACEMENT,
    [assetId, ...file],
    code,
  )
}

async function fileOf(client: PoolClient, assetId: string) {
  const { rows } = await client.query<{
    storage_key: string
    etag: string | null
    content_type: string
    original_filename: string
    size_bytes: string
    width: number | null
    alt_text: string | null
    classification_status: string
    deleted_at: string | null
    updated_by: string | null
    revision: number
  }>(
    `select storage_key, etag, content_type, original_filename, size_bytes, width,
            alt_text, classification_status, deleted_at, updated_by, revision
     from app_public.asset where id = $1`,
    [assetId],
  )
  return rows[0]!
}

async function versionsOf(client: PoolClient, assetId: string) {
  const { rows } = await client.query<{
    id: string
    version: number
    storage_key: string
    original_filename: string
    uploaded_by: string | null
    current: boolean
  }>(
    `select id, version, storage_key, original_filename, uploaded_by, replaced_at is null as current
     from app_public.asset_version where asset_id = $1 order by version`,
    [assetId],
  )
  return rows
}

function restoreVersion(client: PoolClient, versionId: string) {
  return client.query<{ storage_key: string }>(
    `select storage_key from app_public.restore_asset_version($1)`,
    [versionId],
  )
}

function auditActions(client: PoolClient, assetId: string) {
  return withOwner(client, async () => {
    const { rows } = await client.query<{ action: string; user_id: string }>(
      `select action, user_id from app_public.audit_log
       where entity_type = 'asset' and entity_id = $1 order by id`,
      [assetId],
    )
    return rows.map((row) => [row.action, row.user_id])
  })
}

function withReadOnlyPermissions(client: PoolClient) {
  return client.query(
    `select set_config('jwt.claims.permissions', 'content_read asset_read', true)`,
  )
}

describe('begin_asset_replacement', () => {
  test('registers a pending upload that points at the asset, sits in no folder and counts as deleted', () =>
    withUser(async (client, userId) => {
      const assetId = await seedImageAsset(client)
      const stagingId = await beginAssetReplacement(client, assetId)

      const { rows } = await client.query(
        `select a.state, a.category, a.replaces_asset_id, a.created_by, a.deleted_at is not null as deleted,
                (select count(*)::int from app_public.asset_tree t where t.asset_id = a.id) as nodes
         from app_public.asset a where a.id = $1`,
        [stagingId],
      )
      expect(rows).toEqual([
        {
          state: 'pending',
          category: 'image',
          replaces_asset_id: assetId,
          created_by: userId,
          deleted: true,
          nodes: 0,
        },
      ])
      expect((await fileOf(client, assetId)).storage_key).toBe(
        `test/${assetId}`,
      )
      await expectPgError(
        client,
        `select app_public.update_asset_metadata($1, 'alt', '{}', '{}')`,
        [stagingId],
        'BL002',
      )
    }))

  test('refuses another kind of file, a second upload and an asset that is not ready or trashed', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await expectReplacementRefused(client, assetId, 'BL027', [
        'clip.mp4',
        'video/mp4',
        'video',
      ])

      await beginAssetReplacement(client, assetId)
      await expectReplacementRefused(client, assetId, 'BL028')

      const processing = await seedImageAsset(client, 'processing')
      await expectReplacementRefused(client, processing, 'BL002')

      const trashed = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'trashed.png',
        assetId: trashed,
      })
      await deleteAssetNode(client, nodeId)
      await expectReplacementRefused(client, trashed, 'BL002')
    }))

  test('needs asset_write', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await withReadOnlyPermissions(client)
      await expectReplacementRefused(client, assetId, '42501')
    }))
})

describe('promoting a replacement', () => {
  test('the asset serves the new file and both files are versions', () =>
    withUser(async (client, userId) => {
      const assetId = await seedImageAsset(client)
      await client.query(
        `select app_public.update_asset_metadata($1, 'A harbour', '{sea}', '{}')`,
        [assetId],
      )
      const before = await fileOf(client, assetId)

      const stagingId = await beginAssetReplacement(
        client,
        assetId,
        'harbour.webp',
      )
      const staging = await fileOf(client, stagingId)
      expect(await process(client, stagingId)).toBe(assetId)

      expect(await fileOf(client, assetId)).toMatchObject({
        storage_key: staging.storage_key,
        etag: `etag-${stagingId}`,
        content_type: 'image/webp',
        original_filename: 'harbour.webp',
        size_bytes: '200',
        width: 640,
        alt_text: 'A harbour',
        revision: before.revision,
        updated_by: userId,
      })
      expect(await versionsOf(client, assetId)).toMatchObject([
        { version: 1, storage_key: before.storage_key, current: false },
        {
          id: stagingId,
          version: 2,
          storage_key: staging.storage_key,
          original_filename: 'harbour.webp',
          uploaded_by: userId,
          current: true,
        },
      ])
      expect(await existingAssets(client, [stagingId])).toEqual([])
      expect(await auditActions(client, assetId)).toContainEqual([
        'ASSET_REPLACED',
        userId,
      ])
    }))

  test('a further replacement appends a version', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId, 'second.webp')
      await replace(client, assetId, 'third.webp')

      expect(
        (await versionsOf(client, assetId)).map((v) => [
          v.version,
          v.original_filename,
          v.current,
        ]),
      ).toEqual([
        [1, `fixture-${assetId}`, false],
        [2, 'second.webp', false],
        [3, 'third.webp', true],
      ])
    }))

  test('the search document follows the new filename', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId, 'lighthouse.webp')

      const { rows } = await withOwner(client, () =>
        client.query(
          `select 1 from app_public.asset
           where id = $1 and search_text @@ to_tsquery('simple', 'lighthouse:*')`,
          [assetId],
        ),
      )
      expect(rows).toHaveLength(1)
    }))

  test('a classification that has not finished is skipped and its late result is dropped', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await withOwner(client, () =>
        client.query(
          `update app_public.asset set classification_status = 'pending' where id = $1`,
          [assetId],
        ),
      )
      await replace(client, assetId)
      expect((await fileOf(client, assetId)).classification_status).toBe(
        'skipped',
      )

      await withOwner(client, () =>
        client.query(
          `select app_private.set_asset_classification($1, 'The old picture', '{old}', 'p', 'm', 'completed')`,
          [assetId],
        ),
      )
      expect(await fileOf(client, assetId)).toMatchObject({
        alt_text: null,
        classification_status: 'skipped',
      })
    }))

  test('a replacement still lands on an asset that was trashed meanwhile', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, { slug: 'pic.png', assetId })
      const stagingId = await beginAssetReplacement(client, assetId)
      await deleteAssetNode(client, nodeId)

      expect(await process(client, stagingId)).toBe(assetId)
      const asset = await fileOf(client, assetId)
      expect(asset.original_filename).toBe('new.webp')
      expect(asset.deleted_at).not.toBeNull()
    }))

  test('a failed or cancelled upload loses its file, cannot be retried and frees the asset', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)

      const cancelled = await beginAssetReplacement(client, assetId)
      await client.query(`select app_private.expire_asset_upload($1)`, [
        cancelled,
      ])

      const failed = await beginAssetReplacement(client, assetId)
      await client.query(
        `select app_private.mark_asset_uploaded($1, 200, 'etag')`,
        [failed],
      )
      await withOwner(client, () =>
        client.query(
          `select app_private.fail_asset_upload_internal($1, 'processing_error')`,
          [failed],
        ),
      )
      expect(await deletionJobs(client)).toBe(2)
      await expectPgError(
        client,
        `select app_private.retry_asset_processing($1)`,
        [failed],
        'BL002',
      )

      await replace(client, assetId, 'third-try.webp')
      expect((await fileOf(client, assetId)).original_filename).toBe(
        'third-try.webp',
      )
      expect(await versionsOf(client, assetId)).toHaveLength(2)
    }))
})

describe('restore_asset_version', () => {
  test('serves an earlier file again and keeps every version', () =>
    withUser(async (client, userId) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId)
      const [first, second] = await versionsOf(client, assetId)

      const restored = await restoreVersion(client, first!.id)
      expect(restored.rows[0]?.storage_key).toBe(first!.storage_key)

      expect(await fileOf(client, assetId)).toMatchObject({
        storage_key: `test/${assetId}`,
        content_type: 'image/png',
        original_filename: `fixture-${assetId}`,
        size_bytes: '100',
        width: null,
      })
      expect(
        (await versionsOf(client, assetId)).map((v) => [v.id, v.current]),
      ).toEqual([
        [first!.id, true],
        [second!.id, false],
      ])
      expect(await auditActions(client, assetId)).toContainEqual([
        'ASSET_VERSION_RESTORED',
        userId,
      ])
    }))

  test('leaves the current version alone and waits for an upload in flight', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId)
      const [first, second] = await versionsOf(client, assetId)

      await restoreVersion(client, second!.id)
      expect(await auditActions(client, assetId)).not.toContainEqual(
        expect.arrayContaining(['ASSET_VERSION_RESTORED']),
      )

      await beginAssetReplacement(client, assetId)
      await expectPgError(
        client,
        `select app_public.restore_asset_version($1)`,
        [first!.id],
        'BL028',
      )
    }))

  test('needs asset_write and an existing version', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId)
      const [first] = await versionsOf(client, assetId)

      await expectPgError(
        client,
        `select app_public.restore_asset_version($1)`,
        [assetId],
        'P0002',
      )
      await withReadOnlyPermissions(client)
      await expectPgError(
        client,
        `select app_public.restore_asset_version($1)`,
        [first!.id],
        '42501',
      )
    }))
})

describe('purging versions', () => {
  test('purge_asset_versions removes files replaced before the retention window', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      await replace(client, assetId, 'second.webp')
      await replace(client, assetId, 'third.webp')

      const purged = await withOwner(client, async () => {
        await client.query(
          `update app_public.asset_version set replaced_at = now() - interval '31 days'
           where asset_id = $1 and version = 1`,
          [assetId],
        )
        const { rows } = await client.query<{ purged: number }>(
          `select app_private.purge_asset_versions(30) as purged`,
        )
        return rows[0]!.purged
      })

      expect(purged).toBe(1)
      expect((await versionsOf(client, assetId)).map((v) => v.version)).toEqual(
        [2, 3],
      )
      expect(await deletionJobs(client)).toBe(1)
    }))

  test('a purged asset takes its versions and replacement uploads with it', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, { slug: 'pic.png', assetId })
      await replace(client, assetId)
      const cancelled = await beginAssetReplacement(client, assetId)
      await client.query(`select app_private.expire_asset_upload($1)`, [
        cancelled,
      ])
      const versions = await versionsOf(client, assetId)
      const upload = await fileOf(client, cancelled)

      const { rows: keys } = await withOwner(client, () =>
        client.query<{ key: string }>(
          `select key from app_private.asset_storage_keys(array[$1]::uuid[]) key`,
          [assetId],
        ),
      )
      expect(keys.map((row) => row.key).toSorted()).toEqual(
        [...versions.map((v) => v.storage_key), upload.storage_key].toSorted(),
      )

      await deleteAssetNode(client, nodeId)
      await purgeAssetNode(client, nodeId)
      expect(await existingAssets(client, [assetId, cancelled])).toEqual([])
      expect(await versionsOf(client, assetId)).toEqual([])
    }))

  test('an asset whose replacement is still uploading cannot be deleted permanently', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, { slug: 'pic.png', assetId })
      await beginAssetReplacement(client, assetId)
      await deleteAssetNode(client, nodeId)

      await expect(purgeAssetNode(client, nodeId)).rejects.toMatchObject({
        code: 'BL028',
      })
    }))
})
