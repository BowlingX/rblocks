import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { getStorage } from '#lib/storage/index.js'
import { reapAssetUploads } from '#worker/tasks/reap-asset-uploads.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  ensureTestBucket,
  objectDeletionQueued,
  seedAssetRow,
} from '../helpers/storage.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

async function seedPendingUpload(params: {
  expired: boolean
  multipartUploadId?: string | null
}): Promise<{ id: string; storageKey: string }> {
  const id = randomUUID()
  const storageKey = `test/${id}.mp4`
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'pending',
    storageKey,
    contentType: 'video/mp4',
  })
  await owner.client.query(
    `insert into app_private.asset_upload
       (asset_id, declared_size_bytes, declared_content_type, multipart_upload_id, expires_at)
     values ($1, 1000, 'video/mp4', $2, now() + ($3 || ' hours')::interval)`,
    [id, params.multipartUploadId ?? null, params.expired ? '-1' : '1'],
  )
  const nodeId = randomUUID()
  await owner.client.query(
    `insert into app_public.asset_tree (id, asset_id, path, slug, slug_path, node_type)
     values ($1, $2, $3::ltree, $4, $4, 'asset')`,
    [nodeId, id, nodeId.replaceAll('-', '_'), `reap-${id.slice(0, 8)}.mp4`],
  )
  return { id, storageKey }
}

async function readState(id: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{
    state: string
    deleted_at: string | null
    upload_rows: string
    node_rows: string
  }>(
    `select a.state, a.deleted_at,
       (select count(*) from app_private.asset_upload u where u.asset_id = a.id) as upload_rows,
       (select count(*) from app_public.asset_tree t where t.asset_id = a.id) as node_rows
     from app_public.asset a where a.id = $1`,
    [id],
  )
  return rows[0]
}

describe('reapAssetUploads task', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  test('expires stale pendings, removes their nodes and enqueues object cleanup', async () => {
    const stale = await seedPendingUpload({ expired: true })
    const fresh = await seedPendingUpload({ expired: false })

    await reapAssetUploads({}, buildPoolHelpers(getDbPool()))

    const staleState = await readState(stale.id)
    expect(staleState).toMatchObject({
      state: 'expired',
      upload_rows: '0',
      node_rows: '0',
    })
    expect(staleState?.deleted_at).not.toBeNull()

    const freshState = await readState(fresh.id)
    expect(freshState).toMatchObject({ state: 'pending', upload_rows: '1' })

    expect(await objectDeletionQueued(`delete-asset-object:${stale.id}`)).toBe(
      true,
    )
  })

  test('aborts abandoned multipart uploads while expiring', async () => {
    const key = `test/${randomUUID()}.mp4`
    const { uploadId } = await getStorage().createMultipartUpload(
      key,
      'video/mp4',
    )
    const stale = await seedPendingUpload({
      expired: true,
      multipartUploadId: uploadId,
    })
    await using owner = await openOwnerClient()
    await owner.client.query(
      `update app_public.asset set storage_key = $2 where id = $1`,
      [stale.id, key],
    )

    await reapAssetUploads({}, buildPoolHelpers(getDbPool()))

    expect((await readState(stale.id))?.state).toBe('expired')
    await expect(getStorage().listParts(key, uploadId)).rejects.toThrow(
      /NoSuchUpload|not exist/u,
    )
  })

  test('re-enqueues stuck processing assets without a live job', async () => {
    const id = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'processing',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
      sizeBytes: 10,
      updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    })

    await reapAssetUploads({}, buildPoolHelpers(getDbPool()))

    const { rows } = await owner.client.query(
      `select 1 from graphile_worker.jobs
       where task_identifier = 'processAsset' and key = $1`,
      [`process-asset:${id}`],
    )
    expect(rows).toHaveLength(1)
  })

  test('re-enqueues stuck assets whose previous job permanently failed', async () => {
    const id = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'processing',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
      sizeBytes: 10,
      updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    })
    await owner.client.query(
      `select graphile_worker.add_job('processAsset', json_build_object('assetId', $1::text),
         job_key => $2, max_attempts => 3)`,
      [id, `process-asset:${id}`],
    )
    await owner.client.query(
      `update graphile_worker._private_jobs set attempts = max_attempts
       where key = $1`,
      [`process-asset:${id}`],
    )

    await reapAssetUploads({}, buildPoolHelpers(getDbPool()))

    const { rows } = await owner.client.query<{ attempts: number }>(
      `select attempts from graphile_worker.jobs
       where task_identifier = 'processAsset' and key = $1`,
      [`process-asset:${id}`],
    )
    expect(rows[0]?.attempts).toBe(0)
  })

  test('re-enqueues stuck assets whose job holds a stale lock', async () => {
    const id = randomUUID()
    const key = `process-asset:${id}`
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'processing',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
      sizeBytes: 10,
      updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    })
    await owner.client.query(
      `select graphile_worker.add_job('processAsset', json_build_object('assetId', $1::text),
         job_key => $2, max_attempts => 3)`,
      [id, key],
    )
    await owner.client.query(
      `update graphile_worker._private_jobs
       set locked_at = now() - interval '5 hours', locked_by = 'killed-worker', attempts = 1
       where key = $1`,
      [key],
    )

    await reapAssetUploads({}, buildPoolHelpers(getDbPool()))

    const { rows } = await owner.client.query<{ attempts: number }>(
      `select attempts from graphile_worker.jobs where key = $1`,
      [key],
    )
    expect(rows[0]?.attempts).toBe(0)
  })
})
